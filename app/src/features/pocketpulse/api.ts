import {
  cacheTokenShield,
  cacheWalletPulse,
  getProxyBaseUrl,
  loadCachedTokenShield,
  loadCachedWalletPulse,
} from './storage'
import type {
  AlertRule,
  EvaluatedAlert,
  SkrOverview,
  TokenShieldResponse,
  VerifySgtResponse,
  WalletPulseResponse,
} from './types'

async function proxyFetch<T>(path: string, init?: RequestInit, timeoutMs = 15_000): Promise<T> {
  const baseUrl = await getProxyBaseUrl()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
    })
    const json = (await res.json()) as T & { error?: string }
    if (!res.ok) {
      throw new Error(json?.error || `Proxy HTTP ${res.status}`)
    }
    return json
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchProxyHealth(): Promise<{
  status: string
  service: string
  mode: string
  cacheEntries: number
  timestamp: string
}> {
  return proxyFetch('/api/v1/health')
}

export async function fetchWalletPulseWithCache(
  addrOrDomain: string,
): Promise<{ data: WalletPulseResponse; isOfflineCache: boolean }> {
  const target = addrOrDomain.trim()
  try {
    const data = await proxyFetch<WalletPulseResponse>(
      `/api/v1/wallet/${encodeURIComponent(target)}/pulse`,
    )
    await cacheWalletPulse(target, data)
    return { data, isOfflineCache: false }
  } catch (err) {
    const cached = await loadCachedWalletPulse(target)
    if (cached) {
      return { data: cached, isOfflineCache: true }
    }
    throw err
  }
}

export async function fetchTokenShieldWithCache(
  mint: string,
): Promise<{ data: TokenShieldResponse; isOfflineCache: boolean }> {
  const target = mint.trim()
  try {
    const data = await proxyFetch<TokenShieldResponse>(
      `/api/v1/token/${encodeURIComponent(target)}/shield`,
    )
    await cacheTokenShield(target, data)
    return { data, isOfflineCache: false }
  } catch (err) {
    const cached = await loadCachedTokenShield(target)
    if (cached) {
      return { data: cached, isOfflineCache: true }
    }
    throw err
  }
}

export async function fetchSkrOverviewApi(): Promise<SkrOverview> {
  return proxyFetch<SkrOverview>('/api/v1/skr/overview')
}

export async function resolveSkrDomainApi(domain: string): Promise<{
  domain: string
  resolved: boolean
  owner: string | null
  nameAccount: string | null
  expiresAt: string | null
}> {
  return proxyFetch(`/api/v1/skr/resolve/${encodeURIComponent(domain.trim())}`)
}

export async function evaluateAlertsApi(rules: AlertRule[]): Promise<{
  evaluatedAt: string
  dataSource: string
  triggered: EvaluatedAlert[]
  results: EvaluatedAlert[]
}> {
  return proxyFetch('/api/v1/alerts/evaluate', {
    method: 'POST',
    body: JSON.stringify({ rules }),
  })
}

export async function verifySgtApi(params: {
  address: string
  message: string
  signature: string
  encoding?: 'base64' | 'base58'
}): Promise<VerifySgtResponse> {
  return proxyFetch<VerifySgtResponse>('/api/v1/seeker/verify-sgt', {
    method: 'POST',
    body: JSON.stringify(params),
  })
}

export interface ExitQuote {
  verdict: 'fair' | 'caution' | 'costly' | 'no-reference'
  routePriceUsd: number
  referencePriceUsd: number | null
  executionCostPct: number | null
  executionCostUsd: number | null
  priceImpactPct: number | null
  expectedUsdcOut: number
  minUsdcOut: number
  falling: boolean
  plainLanguage: string
  mint: string
  symbol: string
  name: string
  amountIn: number
  valueAtReferenceUsd: number | null
  change24hPct: number | null
  liquidityUsd: number | null
  routeLabels: string[]
  slippageBps: number
  swapTransaction: string | null
  lastValidBlockHeight: number | null
  userPublicKey: string | null
  walletBalance: number | null
  simulation: { ok: boolean; message: string } | null
  network: 'solana-mainnet'
  referenceKind: 'coingecko-aggregated' | 'coingecko-onchain' | 'none'
  referenceSource: string
  quotedAt: string
  expiresAt: string
}

/** Jupiter route to USDC, graded against CoinGecko's onchain reference price by the proxy. */
export async function fetchExitQuoteApi(params: {
  mint: string
  usd?: number
  amount?: number
  user?: string
}): Promise<ExitQuote> {
  const q = new URLSearchParams({ mint: params.mint })
  if (params.amount && params.amount > 0) q.set('amount', String(params.amount))
  else q.set('usd', String(params.usd ?? 25))
  if (params.user) q.set('user', params.user)
  return proxyFetch(`/api/v1/exit/quote?${q.toString()}`, undefined, 25_000)
}
