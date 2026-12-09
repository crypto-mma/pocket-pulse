export const DEFAULT_PROXY_BASE_URL =
  process.env.EXPO_PUBLIC_PROXY_BASE_URL?.trim() || 'https://pocketpulse-api.vercel.app'

export const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
export const SOL_MINT = 'So11111111111111111111111111111111111111112'
export const SGT_GROUP_MINT = 'GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te'

export const COINGECKO_ATTRIBUTION_URL = 'https://www.coingecko.com/en/api'
export const COINGECKO_ATTRIBUTION_TEXT = 'Powered by CoinGecko API'

export const APP_IDENTITY = {
  name: 'PocketPulse',
  uri: 'https://pocketpulse-api.vercel.app',
  icon: 'favicon.ico',
} as const

export const MAINNET_PRESET_WALLETS = [
  {
    id: 'toly',
    label: 'Sample: whale wallet',
    subtitle: 'Public wallet · Live mainnet read-only',
    address: '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY',
  },
  {
    id: 'active-trader',
    label: 'Solana DeFi Wallet',
    subtitle: 'Active SPL Portfolio · Live Mainnet',
    address: 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg',
  },
] as const

export const FEATURED_SHIELD_TOKENS = [
  {
    mint: SKR_MINT,
    symbol: 'SKR',
    name: 'Seeker',
  },
  {
    mint: SOL_MINT,
    symbol: 'SOL',
    name: 'Solana',
  },
  {
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    symbol: 'BONK',
    name: 'Bonk',
  },
  {
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    symbol: 'JUP',
    name: 'Jupiter',
  },
  {
    mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    symbol: 'WIF',
    name: 'dogwifhat',
  },
] as const

const BASE58_CANDIDATE_RE = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g

export function extractSolanaMint(input: string): string | null {
  if (!input) return null
  const matches = input.match(BASE58_CANDIDATE_RE)
  if (!matches || matches.length === 0) return null
  return matches[0] ?? null
}

export function formatUsd(value: number | null | undefined, compact = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (compact) {
    if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`
    if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`
  }
  if (abs >= 1000) {
    return `${sign}$${abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }
  if (abs >= 1) return `${sign}$${abs.toFixed(2)}`
  if (abs >= 0.01) return `${sign}$${abs.toFixed(4)}`
  if (abs === 0) return '$0.00'
  return `${sign}$${abs.toFixed(6)}`
}

export function formatSignedUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const prefix = value > 0 ? '+' : ''
  return `${prefix}${formatUsd(value)}`
}

export function formatPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const prefix = value > 0 ? '+' : ''
  return `${prefix}${value.toFixed(2)}%`
}

export function shortAddr(addr: string, chars = 4): string {
  if (!addr || addr.length <= chars * 2 + 3) return addr
  return `${addr.slice(0, chars)}…${addr.slice(-chars)}`
}
