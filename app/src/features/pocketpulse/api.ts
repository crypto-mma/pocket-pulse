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
