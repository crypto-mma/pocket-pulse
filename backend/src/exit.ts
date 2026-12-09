import type { DataSourceMode } from './types.js'

/**
 * "Exit to USDC" — the action an alert should lead to.
 *
 * A Jupiter route is only half the answer: on a thin long-tail pool the route can
 * quietly pay far less than the token is worth. Every quote is therefore checked
 * against CoinGecko's onchain reference price before the user is asked to sign.
 */

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const USDC_DECIMALS = 6
const JUPITER_BASE = 'https://lite-api.jup.ag/swap/v1'

/** Route may pay up to 2% under CoinGecko before we flag it, 5% before we call it unfair. */
export const FAIR_DEVIATION_PCT = -2
export const UNFAIR_DEVIATION_PCT = -5

export type ExitVerdict = 'fair' | 'caution' | 'unfair' | 'no-reference'

export interface JupiterQuote {
  inputMint: string
  inAmount: string
  outputMint: string
  outAmount: string
  otherAmountThreshold: string
  slippageBps: number
  priceImpactPct: string
  routePlan: Array<{ percent?: number; swapInfo?: { label?: string; ammKey?: string } }>
  [key: string]: unknown
}

export interface ExitAssessment {
  verdict: ExitVerdict
  routePriceUsd: number
  referencePriceUsd: number | null
  deviationPct: number | null
  priceImpactPct: number | null
  expectedUsdcOut: number
  minUsdcOut: number
  plainLanguage: string
}

export interface ExitQuoteResponse extends ExitAssessment {
  mint: string
  symbol: string
  name: string
  amountIn: number
  amountInBaseUnits: string
  valueAtReferenceUsd: number | null
  liquidityUsd: number | null
  routeLabels: string[]
  slippageBps: number
  /** base64 unsigned v0 transaction built by Jupiter for `userPublicKey` (mainnet). */
  swapTransaction: string | null
  lastValidBlockHeight: number | null
  userPublicKey: string | null
  network: 'solana-mainnet'
  referenceSource: DataSourceMode
  routeSource: 'jupiter-lite-api'
  fetchedAt: string
  attribution: string
}

function fmtPct(n: number): string {
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`
}

/** Pure: compare a Jupiter quote with the CoinGecko reference price. */
export function assessExitQuote(params: {
  quote: Pick<JupiterQuote, 'inAmount' | 'outAmount' | 'otherAmountThreshold' | 'priceImpactPct'>
  inputDecimals: number
  referencePriceUsd: number | null
  symbol: string
}): ExitAssessment {
  const amountIn = Number(params.quote.inAmount) / 10 ** params.inputDecimals
  const expectedUsdcOut = Number(params.quote.outAmount) / 10 ** USDC_DECIMALS
  const minUsdcOut = Number(params.quote.otherAmountThreshold) / 10 ** USDC_DECIMALS
  const routePriceUsd = amountIn > 0 ? expectedUsdcOut / amountIn : 0
  const impactRaw = Number(params.quote.priceImpactPct)
  const priceImpactPct = Number.isFinite(impactRaw) ? impactRaw * 100 : null

  const ref = params.referencePriceUsd
  if (ref === null || !(ref > 0) || !(routePriceUsd > 0)) {
    return {
      verdict: 'no-reference',
      routePriceUsd,
      referencePriceUsd: ref,
      deviationPct: null,
      priceImpactPct,
      expectedUsdcOut,
      minUsdcOut,
      plainLanguage: `CoinGecko has no reference price for ${params.symbol} right now, so this route cannot be checked. Sign only if you accept ~$${expectedUsdcOut.toFixed(2)} USDC.`,
    }
  }

  const deviationPct = ((routePriceUsd - ref) / ref) * 100
  let verdict: ExitVerdict
  let plainLanguage: string
  if (deviationPct >= FAIR_DEVIATION_PCT) {
    verdict = 'fair'
    plainLanguage = `Fair exit: the route pays ${fmtPct(deviationPct)} vs CoinGecko's price. You get ~$${expectedUsdcOut.toFixed(2)} USDC (at least $${minUsdcOut.toFixed(2)}).`
  } else if (deviationPct >= UNFAIR_DEVIATION_PCT) {
    verdict = 'caution'
    plainLanguage = `Thin liquidity: the route pays ${fmtPct(deviationPct)} below CoinGecko's price. Consider a smaller size.`
  } else {
    verdict = 'unfair'
    plainLanguage = `Unfair exit: the best route pays ${fmtPct(deviationPct)} below CoinGecko's price — you would lose ~$${(ref * (Number(params.quote.inAmount) / 10 ** params.inputDecimals) - expectedUsdcOut).toFixed(2)} to the pool. Sell less or wait.`
  }

  return {
    verdict,
    routePriceUsd,
    referencePriceUsd: ref,
    deviationPct,
    priceImpactPct,
    expectedUsdcOut,
    minUsdcOut,
    plainLanguage,
  }
}

/** Convert a UI amount to integer base units without float drift on large decimals. */
export function toBaseUnits(amountUi: number, decimals: number): bigint {
  if (!(amountUi > 0) || !Number.isFinite(amountUi)) return 0n
  const [whole, frac = ''] = amountUi.toFixed(Math.min(decimals, 12)).split('.')
  const fracPadded = (frac + '0'.repeat(decimals)).slice(0, decimals)
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fracPadded || '0')
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchJupiterQuote(params: {
  inputMint: string
  amountBaseUnits: bigint
  slippageBps: number
}): Promise<JupiterQuote> {
  const url =
    `${JUPITER_BASE}/quote?inputMint=${params.inputMint}&outputMint=${USDC_MINT}` +
    `&amount=${params.amountBaseUnits.toString()}&slippageBps=${params.slippageBps}`
  const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } })
  const json = (await res.json().catch(() => null)) as (JupiterQuote & { error?: string }) | null
  if (!res.ok || !json || json.error || !json.outAmount) {
    throw new Error(json?.error ? `No Jupiter route: ${json.error}` : `Jupiter quote failed (HTTP ${res.status})`)
  }
  return json
}

export async function buildJupiterSwapTransaction(
  quote: JupiterQuote,
  userPublicKey: string,
): Promise<{ swapTransaction: string; lastValidBlockHeight: number | null }> {
  const res = await fetchWithTimeout(
    `${JUPITER_BASE}/swap`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        quoteResponse: quote,
        userPublicKey,
        wrapAndUnwrapSol: true,
        dynamicComputeUnitLimit: true,
        prioritizationFeeLamports: 'auto',
      }),
    },
    15_000,
  )
  const json = (await res.json().catch(() => null)) as {
    swapTransaction?: string
    lastValidBlockHeight?: number
    error?: string
  } | null
  if (!res.ok || !json?.swapTransaction) {
    throw new Error(json?.error ? `Jupiter swap build failed: ${json.error}` : `Jupiter swap build failed (HTTP ${res.status})`)
  }
  return {
    swapTransaction: json.swapTransaction,
    lastValidBlockHeight: typeof json.lastValidBlockHeight === 'number' ? json.lastValidBlockHeight : null,
  }
}

/** Fallback when CoinGecko is rate-limited: read mint decimals straight from Solana RPC. */
export async function fetchMintDecimalsRpc(rpcUrl: string, mint: string): Promise<number | null> {
  try {
    const res = await fetchWithTimeout(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getTokenSupply', params: [mint] }),
    })
    const json = (await res.json()) as { result?: { value?: { decimals?: number } } }
    const d = json.result?.value?.decimals
    return typeof d === 'number' && d >= 0 && d <= 18 ? d : null
  } catch {
    return null
  }
}
