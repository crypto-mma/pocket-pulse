export type DataSourceMode = 'coingecko-analyst' | 'coingecko-public-fallback'

export interface TokenHolding {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  balance: number
  priceUsd: number
  valueUsd: number
  change24hPct: number | null
  unrealizedPnlUsd: number | null
  realizedPnlUsd: number | null
}

export interface WalletTrade {
  signature: string
  timestamp: string
  kind: string
  summary: string
  tokenSymbol: string | null
  amountUsd: number | null
  explorerUrl: string
}

export interface SkrOverview {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  priceUsd: number
  change24hPct: number | null
  marketCapUsd: number | null
  fdvUsd: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  gtScore: number | null
  holdersCount: number | null
  top10HolderPct: number | null
  top40HolderPct: number | null
  stakingEpochHours: number
  dataSource: DataSourceMode
  fetchedAt: string
}

export interface WalletPulseResponse {
  address: string
  resolvedFromDomain: string | null
  primarySkrDomain: string | null
  network: 'solana-mainnet'
  readOnlyLabel: string
  dataSource: DataSourceMode
  pnlMode: 'analyst' | 'live-24h-mark-to-market'
  totalValueUsd: number
  solBalance: number
  solPriceUsd: number
  realizedPnlUsd: number | null
  unrealizedPnlUsd: number
  change24hUsd: number
  change24hPct: number | null
  topMover: {
    symbol: string
    mint: string
    change24hPct: number
    priceUsd: number
  } | null
  holdings: TokenHolding[]
  recentTrades: WalletTrade[]
  skr: SkrOverview
  fetchedAt: string
  attribution: {
    text: string
    url: string
  }
}

export type ShieldGrade = 'A' | 'B' | 'C' | 'D' | 'F'

export interface ShieldSignal {
  key: string
  label: string
  status: 'safe' | 'warn' | 'danger' | 'unknown'
  detail: string
}

export interface OhlcvCandle {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface TopHolderEntry {
  rank: number
  address: string
  percentage: number | null
  amount: number | null
  pnlUsd: number | null
}

export interface TokenShieldResponse {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  priceUsd: number | null
  change24hPct: number | null
  marketCapUsd: number | null
  fdvUsd: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  gtScore: number | null
  grade: ShieldGrade
  gradeScore: number
  riskSummary: string
  security: {
    mintAuthority: 'yes' | 'no' | 'unknown'
    freezeAuthority: 'yes' | 'no' | 'unknown'
    isHoneypot: 'yes' | 'no' | 'unknown'
  }
  holders: {
    count: number | null
    top10Pct: number | null
    top11To20Pct: number | null
    top21To40Pct: number | null
    top40Pct: number | null
    restPct: number | null
    topAccounts: TopHolderEntry[]
    lastUpdated: string | null
  }
  topPool: {
    address: string
    name: string
    dex: string | null
    liquidityUsd: number | null
    volume24hUsd: number | null
  } | null
  ohlcv24h: OhlcvCandle[]
  signals: ShieldSignal[]
  dataSource: DataSourceMode
  fetchedAt: string
  attribution: {
    text: string
    url: string
  }
}

export type AlertRuleType =
  | 'price_above'
  | 'price_below'
  | 'change_24h_abs'
  | 'top10_holder_pct'

export interface AlertRule {
  id: string
  mint: string
  symbol: string
  type: AlertRuleType
  threshold: number
  enabled: boolean
}

export interface EvaluatedAlert {
  ruleId: string
  mint: string
  symbol: string
  type: AlertRuleType
  threshold: number
  triggered: boolean
  currentValue: number | null
  livePriceUsd: number | null
  change24hPct: number | null
  top10HolderPct: number | null
  title: string
  body: string
}

export interface VerifySgtResponse {
  verified: boolean
  signatureValid: boolean
  address: string
  hasSgt: boolean
  sgtCount: number
  sgtMemberNumbers: string[]
  primarySkrDomain: string | null
  tier: 'seeker-verified' | 'standard'
  guardrailSlotLimit: 10 | 3
  label: string
  verifiedAt: string
}

export interface WidgetSnapshot {
  walletLabel: string
  walletAddress: string
  totalValueUsd: number
  unrealizedPnlUsd: number
  realizedPnlUsd: number | null
  change24hPct: number | null
  topMoverSymbol: string
  topMoverChangePct: number | null
  skrPriceUsd: number
  skrChange24hPct: number | null
  activeRulesCount: number
  readOnlyLabel: string
  updatedAt: string
}
