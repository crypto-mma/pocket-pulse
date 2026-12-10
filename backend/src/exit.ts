import type { DataSourceMode } from './types.js'

/**
 * "Exit to USDC" — the action an alert should lead to.
 *
 * The question this answers is personal: how much of *my* position does selling right now
 * cost me? The USDC a Jupiter route would pay is compared with what the same amount is worth
 * at CoinGecko's aggregated market price. The difference is the user's execution cost
 * (price impact + route spread), shown in dollars and percent before they sign.
 */

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const USDC_DECIMALS = 6
const JUPITER_BASE = 'https://lite-api.jup.ag/swap/v1'

/** Execution cost thresholds, as % of the position's CoinGecko value. */
export const FAIR_COST_PCT = 2
export const COSTLY_COST_PCT = 5
/** A 24h drop this deep means waiting is a risk too; the copy says so. */
export const CRASH_CHANGE_PCT = -30
/** Jupiter transactions carry a recent blockhash; re-quote after this long. */
export const QUOTE_TTL_MS = 30_000

export type ExitVerdict = 'fair' | 'caution' | 'costly' | 'no-reference'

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
  /** What selling costs the user vs CoinGecko value, in % (positive = user receives less). */
  executionCostPct: number | null
  executionCostUsd: number | null
  priceImpactPct: number | null
  expectedUsdcOut: number
  minUsdcOut: number
  falling: boolean
  plainLanguage: string
}

export interface ExitSimulation {
  ok: boolean
  message: string
}

export interface ExitQuoteResponse extends ExitAssessment {
  mint: string
  symbol: string
  name: string
  amountIn: number
  amountInBaseUnits: string
  valueAtReferenceUsd: number | null
  change24hPct: number | null
  liquidityUsd: number | null
  routeLabels: string[]
  slippageBps: number
  /** base64 unsigned v0 transaction built by Jupiter for `userPublicKey` (mainnet). */
  swapTransaction: string | null
  lastValidBlockHeight: number | null
  userPublicKey: string | null
  /** The connected wallet's mainnet balance of this token (null if no wallet given). */
  walletBalance: number | null
  simulation: ExitSimulation | null
  network: 'solana-mainnet'
  referenceKind: 'coingecko-aggregated' | 'coingecko-onchain' | 'none'
  referenceSource: DataSourceMode
  routeSource: 'jupiter-lite-api'
  quotedAt: string
  expiresAt: string
  attribution: string
}

function usd(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Pure: what does this route cost the seller, measured against CoinGecko's price? */
export function assessExitQuote(params: {
  quote: Pick<JupiterQuote, 'inAmount' | 'outAmount' | 'otherAmountThreshold' | 'priceImpactPct'>
  inputDecimals: number
  referencePriceUsd: number | null
  change24hPct?: number | null
  symbol: string
}): ExitAssessment {
  const amountIn = Number(params.quote.inAmount) / 10 ** params.inputDecimals
  const expectedUsdcOut = Number(params.quote.outAmount) / 10 ** USDC_DECIMALS
  const minUsdcOut = Number(params.quote.otherAmountThreshold) / 10 ** USDC_DECIMALS
  const routePriceUsd = amountIn > 0 ? expectedUsdcOut / amountIn : 0
  const impactRaw = Number(params.quote.priceImpactPct)
  const priceImpactPct = Number.isFinite(impactRaw) ? impactRaw * 100 : null
  const falling = params.change24hPct != null && params.change24hPct <= CRASH_CHANGE_PCT

  const ref = params.referencePriceUsd
  if (ref === null || !(ref > 0) || !(routePriceUsd > 0)) {
    return {
      verdict: 'no-reference',
      routePriceUsd,
      referencePriceUsd: ref,
      executionCostPct: null,
      executionCostUsd: null,
      priceImpactPct,
      expectedUsdcOut,
      minUsdcOut,
      falling,
      plainLanguage: `CoinGecko has no price for ${params.symbol} right now, so the cost of this exit cannot be checked. You would receive about ${usd(expectedUsdcOut)} USDC.`,
    }
  }

  const valueAtRef = ref * amountIn
  const executionCostUsd = valueAtRef - expectedUsdcOut
  const executionCostPct = (executionCostUsd / valueAtRef) * 100
  const costText =
    executionCostPct <= 0
      ? `slightly above CoinGecko's price (${usd(-executionCostUsd)} better)`
      : `${executionCostPct.toFixed(2)}% (${usd(executionCostUsd)}) under CoinGecko's price`

  let verdict: ExitVerdict
  let plainLanguage: string
  if (executionCostPct <= FAIR_COST_PCT) {
    verdict = 'fair'
    plainLanguage = `Fair exit: you get ${usd(expectedUsdcOut)} USDC (at least ${usd(minUsdcOut)}), ${costText}.`
  } else if (executionCostPct <= COSTLY_COST_PCT) {
    verdict = 'caution'
    plainLanguage = `Selling this size costs you ${costText}. A smaller exit costs less.`
  } else {
    verdict = 'costly'
    plainLanguage = `Expensive exit: you would receive ${usd(expectedUsdcOut)} for ${params.symbol} worth ${usd(valueAtRef)} at CoinGecko's price — a ${usd(executionCostUsd)} cost. Sell a smaller part.`
  }
  if (falling) {
    plainLanguage += ` ${params.symbol} is down ${Math.abs(params.change24hPct ?? 0).toFixed(0)}% in 24h, so waiting is a risk too.`
  }

  return {
    verdict,
    routePriceUsd,
    referencePriceUsd: ref,
    executionCostPct,
    executionCostUsd,
    priceImpactPct,
    expectedUsdcOut,
    minUsdcOut,
    falling,
    plainLanguage,
  }
}

/** Convert a UI amount to integer base units without float drift on large decimals. */
export function toBaseUnits(amountUi: number, decimals: number): bigint {
  if (!(amountUi > 0) || !Number.isFinite(amountUi) || amountUi >= 1e18) return 0n
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) return 0n
  const fixed = amountUi.toFixed(Math.min(decimals, 12))
  if (fixed.includes('e') || fixed.includes('E')) return 0n
  const [whole, frac = ''] = fixed.split('.')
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

async function rpc<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T | null> {
  try {
    const res = await fetchWithTimeout(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    })
    const json = (await res.json()) as { result?: T }
    return json.result ?? null
  } catch {
    return null
  }
}

/** Connected wallet's mainnet balance of `mint` (UI units). SOL is native lamports + wSOL. */
export async function fetchWalletTokenBalance(rpcUrl: string, owner: string, mint: string): Promise<number | null> {
  const parsed = await rpc<{
    value?: Array<{ account?: { data?: { parsed?: { info?: { tokenAmount?: { uiAmount?: number | null } } } } } }>
  }>(rpcUrl, 'getTokenAccountsByOwner', [owner, { mint }, { encoding: 'jsonParsed' }])
  if (!parsed?.value) return null
  let total = parsed.value.reduce((acc, a) => acc + (a.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0), 0)
  if (mint === 'So11111111111111111111111111111111111111112') {
    const bal = await rpc<{ value?: number }>(rpcUrl, 'getBalance', [owner])
    total += (bal?.value ?? 0) / 1e9
  }
  return total
}

/** Dry-run the unsigned swap on mainnet so a wallet that can't complete it is told before signing. */
export async function simulateSwap(rpcUrl: string, swapTransactionB64: string, symbol: string): Promise<ExitSimulation> {
  const result = await rpc<{ value?: { err?: unknown; logs?: string[] | null } }>(rpcUrl, 'simulateTransaction', [
    swapTransactionB64,
    { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true, commitment: 'processed' },
  ])
  if (!result?.value) {
    return { ok: false, message: 'Simulation unavailable (RPC busy). The swap was still built.' }
  }
  if (result.value.err == null) {
    return { ok: true, message: 'Simulated on mainnet: this swap would succeed now.' }
  }
  const logs = (result.value.logs ?? []).join(' ').toLowerCase()
  const errText = JSON.stringify(result.value.err).toLowerCase()
  if (logs.includes('insufficient') || errText.includes('insufficient') || errText.includes('accountnotfound')) {
    return {
      ok: false,
      message: `Simulated on mainnet: this wallet doesn't hold enough ${symbol} (or SOL for fees) to complete the swap.`,
    }
  }
  return { ok: false, message: `Simulated on mainnet: the swap would fail (${JSON.stringify(result.value.err).slice(0, 80)}).` }
}
