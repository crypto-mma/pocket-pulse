import { TtlCache } from './cache.js'
import { computeShieldScore } from './shield.js'
import {
  DEFAULT_MAINNET_RPC,
  SKR_MINT,
  SOL_MINT,
  fetchTokenLargestAccountsRpc,
  fetchWalletRpcSnapshot,
  lookupPrimarySkrDomainServer,
} from './solana.js'

const KNOWN_SYMBOLS: Record<string, string> = { [SKR_MINT]: 'SKR', [SOL_MINT]: 'SOL' }
import type {
  AlertRuleInput,
  BackendEnv,
  DataSourceMode,
  EvaluatedAlert,
  OhlcvCandle,
  SkrOverview,
  TokenHolding,
  TokenShieldResponse,
  TopHolderEntry,
  WalletPulseResponse,
  WalletTrade,
} from './types.js'

const CG_PRO_BASE = 'https://pro-api.coingecko.com/api/v3'
const CG_PUBLIC_BASE = 'https://api.coingecko.com/api/v3'
const GECKOTERMINAL_BASE = 'https://api.geckoterminal.com/api/v2'

export const COINGECKO_ATTRIBUTION = {
  text: 'Powered by CoinGecko API',
  url: 'https://www.coingecko.com/en/api',
}

// Well-known liquid Solana mints prioritized during public fallback pricing
const PRIORITY_MINTS = new Set<string>([
  SKR_MINT,
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
  'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', // BONK
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', // JUP
  'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', // WIF
  'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', // PYTH
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', // RAY
  'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So', // mSOL
  'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', // JitoSOL
  '27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4', // JLP
])

export const CURATED_MAINNET_PRESETS = [
  {
    id: 'sample-whale',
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
]

export const FEATURED_TOKENS = [
  {
    mint: SKR_MINT,
    symbol: 'SKR',
    name: 'Seeker',
  },
  {
    mint: SOL_MINT,
    symbol: 'SOL',
    name: 'Wrapped SOL',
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
]

function parseNum(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }
  return null
}

function parseAuthorityFlag(v: unknown): 'yes' | 'no' | 'unknown' {
  if (v === true || v === 'yes' || v === 'enabled') return 'yes'
  if (v === false || v === 'no' || v === 'disabled' || v === 'revoked') return 'no'
  return 'unknown'
}

export class CoinGeckoProxyService {
  constructor(
    private readonly cache: TtlCache,
    private readonly getEnv: () => BackendEnv,
  ) {}

  private getApiKey(): string | undefined {
    const key = this.getEnv().COINGECKO_API_KEY?.trim()
    if (!key || key === 'your_key_here') return undefined
    return key
  }

  private getMainnetRpcUrl(): string {
    return this.getEnv().SOLANA_MAINNET_RPC_URL?.trim() || DEFAULT_MAINNET_RPC
  }

  public getMode(): DataSourceMode {
    return this.getApiKey() ? 'coingecko-analyst' : 'coingecko-public-fallback'
  }

  private staleStore = new Map<string, unknown>()

  private async fetchJson<T>(
    url: string,
    headers: Record<string, string> = {},
    timeoutMs = 10_000,
    cacheKey?: string,
    ttlMs = 60_000,
  ): Promise<T | null> {
    if (cacheKey) {
      const hit = this.cache.get<T>(cacheKey)
      if (hit) return hit
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const res = await fetch(url, {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'PocketPulseProxy/1.0',
            ...headers,
          },
          signal: controller.signal,
        })
        if (res.status === 429 && attempt === 0) {
          clearTimeout(timer)
          await new Promise((r) => setTimeout(r, 1500))
          continue
        }
        if (!res.ok) {
          clearTimeout(timer)
          return cacheKey ? ((this.staleStore.get(cacheKey) as T | undefined) ?? null) : null
        }
        const json = (await res.json()) as T
        if (cacheKey) {
          this.cache.set(cacheKey, json, ttlMs)
          this.staleStore.set(cacheKey, json)
        }
        return json
      } catch {
        if (attempt === 1 && cacheKey) {
          return (this.staleStore.get(cacheKey) as T | undefined) ?? null
        }
      } finally {
        clearTimeout(timer)
      }
    }
    return cacheKey ? ((this.staleStore.get(cacheKey) as T | undefined) ?? null) : null
  }

  private async fetchOnchain<T>(
    path: string,
    ttlMs = 60_000,
  ): Promise<{ data: T | null; mode: DataSourceMode }> {
    const apiKey = this.getApiKey()
    if (apiKey) {
      const proData = await this.fetchJson<T>(
        `${CG_PRO_BASE}/onchain${path}`,
        { 'x-cg-pro-api-key': apiKey },
        10_000,
        `pro:${path}`,
        ttlMs,
      )
      if (proData) {
        return { data: proData, mode: 'coingecko-analyst' }
      }
    }
    const pubData = await this.fetchJson<T>(
      `${GECKOTERMINAL_BASE}${path}`,
      {},
      10_000,
      `gt:${path}`,
      ttlMs,
    )
    return { data: pubData, mode: 'coingecko-public-fallback' }
  }

  private async fetchSolPrice(): Promise<{ priceUsd: number; change24hPct: number | null }> {
    const cached = this.cache.get<{ priceUsd: number; change24hPct: number | null }>('sol:price')
    if (cached) return cached

    const apiKey = this.getApiKey()
    if (apiKey) {
      const pro = await this.fetchJson<{ solana?: { usd?: number; usd_24h_change?: number } }>(
        `${CG_PRO_BASE}/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true`,
        { 'x-cg-pro-api-key': apiKey },
      )
      if (pro?.solana?.usd) {
        const out = {
          priceUsd: pro.solana.usd,
          change24hPct: parseNum(pro.solana.usd_24h_change),
        }
        this.cache.set('sol:price', out, 30_000)
        return out
      }
    }

    const pub = await this.fetchJson<{ solana?: { usd?: number; usd_24h_change?: number } }>(
      `${CG_PUBLIC_BASE}/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true`,
    )
    if (pub?.solana?.usd) {
      const out = {
        priceUsd: pub.solana.usd,
        change24hPct: parseNum(pub.solana.usd_24h_change),
      }
      this.cache.set('sol:price', out, 30_000)
      return out
    }

    // Fallback to GeckoTerminal wrapped SOL token endpoint. Take the 24h change from
    // its deepest pool so a SOL-heavy wallet never shows a silent 0% day.
    const gt = await this.fetchJson<{
      data?: { attributes?: { price_usd?: string } }
      included?: Array<{ attributes?: { price_change_percentage?: { h24?: string } } }>
    }>(`${GECKOTERMINAL_BASE}/networks/solana/tokens/${SOL_MINT}?include=top_pools`)
    const gtPrice = parseNum(gt?.data?.attributes?.price_usd) ?? 0
    const gtChange = parseNum(gt?.included?.[0]?.attributes?.price_change_percentage?.h24)
    const out = { priceUsd: gtPrice, change24hPct: gtChange }
    if (gtPrice > 0) this.cache.set('sol:price', out, 30_000)
    return out
  }

  /**
   * CoinGecko reference for an exit. The price is CoinGecko's aggregated market price for
   * the token (`/simple/token_price`, across venues), fetched fresh (10 s cache), so it is not
   * just the same pool the swap routes through. Decimals, name and liquidity come from the
   * onchain token endpoint. Falls back to the onchain price only when the aggregated one is
   * unavailable, and says which one was used.
   */
  public async getTokenMarketBasics(mint: string): Promise<{
    mint: string
    symbol: string
    name: string
    decimals: number | null
    priceUsd: number | null
    change24hPct: number | null
    liquidityUsd: number | null
    referenceKind: 'coingecko-aggregated' | 'coingecko-onchain' | 'none'
    dataSource: DataSourceMode
  }> {
    const apiKey = this.getApiKey()
    const base = apiKey ? CG_PRO_BASE : CG_PUBLIC_BASE
    const [onchain, tp] = await Promise.all([
      this.fetchOnchain<{
        data?: {
          attributes?: {
            name?: string
            symbol?: string
            decimals?: number | string
            price_usd?: string
            total_reserve_in_usd?: string
          }
        }
      }>(`/networks/solana/tokens/${mint}`, 300_000),
      this.fetchJson<Record<string, { usd?: number; usd_24h_change?: number }>>(
        `${base}/simple/token_price/solana?contract_addresses=${mint}&vs_currencies=usd&include_24hr_change=true`,
        apiKey ? { 'x-cg-pro-api-key': apiKey } : {},
        8_000,
        `tp:${mint}`,
        10_000,
      ),
    ])
    // GeckoTerminal's public endpoint is rate-limited; when it fails, reuse the last good
    // name/symbol/decimals for this mint (24 h) instead of showing a generic "TOKEN".
    const metaKey = `meta:${mint}`
    const fresh = onchain.data?.data?.attributes
    if (fresh?.symbol) this.cache.set(metaKey, fresh, 86_400_000)
    const attr = fresh ?? this.cache.get<NonNullable<typeof fresh>>(metaKey) ?? undefined
    const decimals = parseNum(attr?.decimals)
    const entry = tp ? (tp[mint] ?? tp[mint.toLowerCase()]) : undefined
    const rawAgg = parseNum(entry?.usd)
    const rawOnchain = parseNum(attr?.price_usd)
    const aggregated = rawAgg !== null && rawAgg > 0 ? rawAgg : null
    const onchainPrice = rawOnchain !== null && rawOnchain > 0 ? rawOnchain : null
    const priceUsd = aggregated ?? onchainPrice
    return {
      mint,
      symbol: attr?.symbol ?? KNOWN_SYMBOLS[mint] ?? 'TOKEN',
      name: attr?.name ?? 'Unknown token',
      decimals: decimals !== null && decimals >= 0 && decimals <= 18 ? Math.round(decimals) : null,
      priceUsd,
      change24hPct: parseNum(entry?.usd_24h_change),
      liquidityUsd: parseNum(attr?.total_reserve_in_usd),
      referenceKind: aggregated !== null ? 'coingecko-aggregated' : onchainPrice !== null ? 'coingecko-onchain' : 'none',
      dataSource: onchain.mode,
    }
  }

  public async getSkrOverview(): Promise<SkrOverview> {
    const cacheKey = `skr:overview:${this.getMode()}`
    const cached = this.cache.get<SkrOverview>(cacheKey)
    if (cached) return cached

    const [tokenRes, infoRes] = await Promise.all([
      this.fetchOnchain<{
        data?: {
          attributes?: {
            name?: string
            symbol?: string
            image_url?: string
            price_usd?: string
            fdv_usd?: string
            market_cap_usd?: string
            total_reserve_in_usd?: string
            volume_usd?: { h24?: string }
          }
        }
        included?: Array<{
          type?: string
          attributes?: {
            address?: string
            name?: string
            reserve_in_usd?: string
            volume_usd?: { h24?: string }
            price_change_percentage?: { h24?: string }
          }
        }>
      }>(`/networks/solana/tokens/${SKR_MINT}?include=top_pools`, 60_000),
      this.fetchOnchain<{
        data?: {
          attributes?: {
            gt_score?: number
            holders?: {
              count?: number
              distribution_percentage?: {
                top_10?: string
                '11_20'?: string
                '21_40'?: string
              }
            }
          }
        }
      }>(`/networks/solana/tokens/${SKR_MINT}/info`, 60_000),
    ])

    const attr = tokenRes.data?.data?.attributes
    const infoAttr = infoRes.data?.data?.attributes
    const topPoolIncluded = tokenRes.data?.included?.find((i) => i.type === 'pool')
    const topPoolChange = parseNum(topPoolIncluded?.attributes?.price_change_percentage?.h24)
    const dist = infoAttr?.holders?.distribution_percentage
    const top10 = parseNum(dist?.top_10)
    const top11To20 = parseNum(dist?.['11_20'])
    const top21To40 = parseNum(dist?.['21_40'])
    const top40 =
      top10 !== null ? Number((top10 + (top11To20 ?? 0) + (top21To40 ?? 0)).toFixed(2)) : null

    const overview: SkrOverview = {
      mint: SKR_MINT,
      symbol: attr?.symbol ?? 'SKR',
      name: attr?.name ?? 'Seeker',
      imageUrl: attr?.image_url ?? null,
      priceUsd: parseNum(attr?.price_usd) ?? 0,
      change24hPct: topPoolChange,
      marketCapUsd: parseNum(attr?.market_cap_usd),
      fdvUsd: parseNum(attr?.fdv_usd),
      liquidityUsd: parseNum(attr?.total_reserve_in_usd),
      volume24hUsd: parseNum(attr?.volume_usd?.h24),
      gtScore: parseNum(infoAttr?.gt_score),
      holdersCount: parseNum(infoAttr?.holders?.count),
      top10HolderPct: top10 !== null ? Number(top10.toFixed(2)) : null,
      top40HolderPct: top40,
      dataSource: tokenRes.mode,
      fetchedAt: new Date().toISOString(),
    }

    this.cache.set(cacheKey, overview, 60_000)
    return overview
  }

  public async getTokenShield(mint: string): Promise<TokenShieldResponse> {
    const cacheKey = `token:shield:${mint}:${this.getMode()}`
    const cached = this.cache.get<TokenShieldResponse>(cacheKey)
    if (cached) return cached

    const apiKey = this.getApiKey()
    const [tokenRes, infoRes, analystHoldersRes] = await Promise.all([
      this.fetchOnchain<{
        data?: {
          attributes?: {
            name?: string
            symbol?: string
            image_url?: string
            price_usd?: string
            fdv_usd?: string
            market_cap_usd?: string
            total_reserve_in_usd?: string
            volume_usd?: { h24?: string }
          }
        }
        included?: Array<{
          type?: string
          attributes?: {
            address?: string
            name?: string
            reserve_in_usd?: string
            volume_usd?: { h24?: string }
            price_change_percentage?: { h24?: string }
          }
          relationships?: {
            dex?: { data?: { id?: string } }
          }
        }>
      }>(`/networks/solana/tokens/${mint}?include=top_pools`, 60_000),
      this.fetchOnchain<{
        data?: {
          attributes?: {
            name?: string
            symbol?: string
            image_url?: string
            gt_score?: number
            mint_authority?: unknown
            freeze_authority?: unknown
            is_honeypot?: unknown
            holders?: {
              count?: number
              last_updated?: string
              distribution_percentage?: {
                top_10?: string
                '11_20'?: string
                '21_40'?: string
                rest?: string
              }
            }
          }
        }
      }>(`/networks/solana/tokens/${mint}/info`, 60_000),
      apiKey
        ? this.fetchJson<{
            data?: {
              attributes?: {
                holders?: Array<{
                  rank?: number
                  address?: string
                  percentage?: string | number
                  amount?: string | number
                  pnl_usd?: string | number
                }>
              }
            }
          }>(
            `${CG_PRO_BASE}/onchain/networks/solana/tokens/${mint}/top_holders?holders=max&include_pnl_details=true`,
            { 'x-cg-pro-api-key': apiKey },
            10_000,
            `pro:holders:${mint}`,
            60_000,
          )
        : Promise.resolve(null),
    ])

    const tokenAttr = tokenRes.data?.data?.attributes
    const infoAttr = infoRes.data?.data?.attributes
    const topPoolRaw = tokenRes.data?.included?.find((i) => i.type === 'pool')
    const topPoolAddress = topPoolRaw?.attributes?.address ?? null

    let ohlcv24h: OhlcvCandle[] = []
    if (topPoolAddress) {
      const ohlcvRes = await this.fetchOnchain<{
        data?: {
          attributes?: {
            ohlcv_list?: Array<[number, number, number, number, number, number]>
          }
        }
      }>(`/networks/solana/pools/${topPoolAddress}/ohlcv/hour?aggregate=1&limit=24`, 60_000)
      const list = ohlcvRes.data?.data?.attributes?.ohlcv_list ?? []
      ohlcv24h = list
        .map(([timestamp, open, high, low, close, volume]) => ({
          timestamp,
          open,
          high,
          low,
          close,
          volume,
        }))
        .reverse()
    }

    let topAccounts: TopHolderEntry[] = []
    const analystList = analystHoldersRes?.data?.attributes?.holders
    if (Array.isArray(analystList) && analystList.length > 0) {
      topAccounts = analystList.slice(0, 10).map((h, idx) => ({
        rank: h.rank ?? idx + 1,
        address: h.address ?? '',
        percentage: parseNum(h.percentage),
        amount: parseNum(h.amount),
        pnlUsd: parseNum(h.pnl_usd),
      }))
    } else {
      const rpcLargest = await fetchTokenLargestAccountsRpc(mint, this.getMainnetRpcUrl())
      topAccounts = rpcLargest.map((acc, idx) => ({
        rank: idx + 1,
        address: acc.address,
        percentage: acc.percentage,
        amount: acc.uiAmount,
        pnlUsd: null,
      }))
    }

    const dist = infoAttr?.holders?.distribution_percentage
    const top10Pct = parseNum(dist?.top_10)
    const top11To20Pct = parseNum(dist?.['11_20'])
    const top21To40Pct = parseNum(dist?.['21_40'])
    const restPct = parseNum(dist?.rest)
    const top40Pct =
      top10Pct !== null
        ? Number((top10Pct + (top11To20Pct ?? 0) + (top21To40Pct ?? 0)).toFixed(2))
        : null

    const mintAuthority = parseAuthorityFlag(infoAttr?.mint_authority)
    const freezeAuthority = parseAuthorityFlag(infoAttr?.freeze_authority)
    const isHoneypot = parseAuthorityFlag(infoAttr?.is_honeypot)
    const liquidityUsd =
      parseNum(tokenAttr?.total_reserve_in_usd) ?? parseNum(topPoolRaw?.attributes?.reserve_in_usd)
    const gtScore = parseNum(infoAttr?.gt_score)

    const scored = computeShieldScore({
      mintAuthority,
      freezeAuthority,
      isHoneypot,
      top10Pct,
      liquidityUsd,
      gtScore,
    })

    const shield: TokenShieldResponse = {
      mint,
      symbol: tokenAttr?.symbol ?? infoAttr?.symbol ?? mint.slice(0, 6),
      name: tokenAttr?.name ?? infoAttr?.name ?? 'Solana SPL Token',
      imageUrl: tokenAttr?.image_url ?? infoAttr?.image_url ?? null,
      priceUsd: parseNum(tokenAttr?.price_usd),
      change24hPct: parseNum(topPoolRaw?.attributes?.price_change_percentage?.h24),
      marketCapUsd: parseNum(tokenAttr?.market_cap_usd),
      fdvUsd: parseNum(tokenAttr?.fdv_usd),
      liquidityUsd,
      volume24hUsd:
        parseNum(tokenAttr?.volume_usd?.h24) ?? parseNum(topPoolRaw?.attributes?.volume_usd?.h24),
      gtScore,
      grade: scored.grade,
      gradeScore: scored.gradeScore,
      riskSummary: scored.riskSummary,
      security: {
        mintAuthority,
        freezeAuthority,
        isHoneypot,
      },
      holders: {
        count: parseNum(infoAttr?.holders?.count),
        top10Pct: top10Pct !== null ? Number(top10Pct.toFixed(2)) : null,
        top11To20Pct: top11To20Pct !== null ? Number(top11To20Pct.toFixed(2)) : null,
        top21To40Pct: top21To40Pct !== null ? Number(top21To40Pct.toFixed(2)) : null,
        top40Pct,
        restPct: restPct !== null ? Number(restPct.toFixed(2)) : null,
        topAccounts,
        lastUpdated: infoAttr?.holders?.last_updated ?? null,
      },
      topPool: topPoolAddress
        ? {
            address: topPoolAddress,
            name: topPoolRaw?.attributes?.name ?? 'Top Pool',
            dex: topPoolRaw?.relationships?.dex?.data?.id ?? null,
            liquidityUsd: parseNum(topPoolRaw?.attributes?.reserve_in_usd),
            volume24hUsd: parseNum(topPoolRaw?.attributes?.volume_usd?.h24),
          }
        : null,
      ohlcv24h,
      signals: scored.signals,
      dataSource: tokenRes.mode,
      fetchedAt: new Date().toISOString(),
      attribution: COINGECKO_ATTRIBUTION,
    }

    this.cache.set(cacheKey, shield, 30_000)
    return shield
  }

  public async getWalletPulse(
    walletAddress: string,
    resolvedFromDomain: string | null = null,
  ): Promise<WalletPulseResponse> {
    const cacheKey = `wallet:pulse:${walletAddress}:${this.getMode()}`
    const cached = this.cache.get<WalletPulseResponse>(cacheKey)
    if (cached) {
      return { ...cached, resolvedFromDomain }
    }

    const apiKey = this.getApiKey()
    const [skr, solPrice, primarySkrDomain] = await Promise.all([
      this.getSkrOverview(),
      this.fetchSolPrice(),
      lookupPrimarySkrDomainServer(walletAddress, this.getMainnetRpcUrl()),
    ])

    // Path A: CoinGecko Analyst Wallet PnL + Balances + Trades (when COINGECKO_API_KEY is configured)
    if (apiKey) {
      const headers = { 'x-cg-pro-api-key': apiKey }
      const [pnlRes, balRes, tradesRes] = await Promise.all([
        this.fetchJson<Record<string, unknown>>(
          `${CG_PRO_BASE}/onchain/wallets/${walletAddress}/pnl?networks=solana`,
          headers,
        ),
        this.fetchJson<Record<string, unknown>>(
          `${CG_PRO_BASE}/onchain/wallets/${walletAddress}/balances?networks=solana`,
          headers,
        ),
        this.fetchJson<Record<string, unknown>>(
          `${CG_PRO_BASE}/onchain/networks/solana/wallets/${walletAddress}/trades`,
          headers,
        ),
      ])

      const parsedAnalyst = this.tryParseAnalystWallet({
        walletAddress,
        resolvedFromDomain,
        primarySkrDomain,
        pnlRes,
        balRes,
        tradesRes,
        solPrice,
        skr,
      })
      if (parsedAnalyst) {
        this.cache.set(cacheKey, parsedAnalyst, 30_000)
        return parsedAnalyst
      }
    }

    // Path B: 100% Live Solana Mainnet RPC + CoinGecko / GeckoTerminal Public Pricing Fallback
    const rpcSnap = await fetchWalletRpcSnapshot(walletAddress, this.getMainnetRpcUrl())

    // Pick priority tokens + up to 25 remaining tokens for batch GeckoTerminal metadata & pricing
    const prioritized = [...rpcSnap.splHoldings].sort((a, b) => {
      const aPri = PRIORITY_MINTS.has(a.mint) ? 1 : 0
      const bPri = PRIORITY_MINTS.has(b.mint) ? 1 : 0
      if (aPri !== bPri) return bPri - aPri
      return b.uiAmount - a.uiAmount
    })
    const queryMints = prioritized.slice(0, 28).map((h) => h.mint)

    interface MultiTokenAttr {
      address?: string
      symbol?: string
      name?: string
      image_url?: string
      price_usd?: string
    }
    const tokenMetaMap = new Map<string, MultiTokenAttr>()
    const priceChangeMap = new Map<string, { priceUsd: number; change24hPct: number | null }>()

    if (queryMints.length > 0) {
      const joined = queryMints.join(',')
      const multiRes = await this.fetchOnchain<{
        data?: Array<{
          attributes?: MultiTokenAttr
          relationships?: { top_pools?: { data?: Array<{ id?: string }> } }
        }>
        included?: Array<{
          id?: string
          type?: string
          attributes?: { price_change_percentage?: { h24?: string } }
        }>
      }>(`/networks/solana/tokens/multi/${joined}?include=top_pools`, 60_000)

      const poolChangeMap = new Map<string, number>()
      for (const inc of multiRes.data?.included ?? []) {
        if (inc.type === 'pool' && inc.id) {
          const ch = parseNum(inc.attributes?.price_change_percentage?.h24)
          if (ch !== null) poolChangeMap.set(inc.id, ch)
        }
      }

      for (const item of multiRes.data?.data ?? []) {
        const attr = item.attributes
        if (attr?.address) {
          tokenMetaMap.set(attr.address, attr)
          const p = parseNum(attr.price_usd)
          if (p !== null && p > 0) {
            const topPoolId = item.relationships?.top_pools?.data?.[0]?.id
            const ch = topPoolId ? (poolChangeMap.get(topPoolId) ?? null) : null
            priceChangeMap.set(attr.address, { priceUsd: p, change24hPct: ch })
          }
        }
      }
    }

    const holdings: TokenHolding[] = []
    const solValueUsd = rpcSnap.solBalance * solPrice.priceUsd
    const solChange24hUsd =
      solPrice.change24hPct !== null
        ? solValueUsd - solValueUsd / (1 + solPrice.change24hPct / 100)
        : 0

    holdings.push({
      mint: SOL_MINT,
      symbol: 'SOL',
      name: 'Solana',
      imageUrl: 'https://assets.coingecko.com/coins/images/4128/small/solana.png',
      balance: Number(rpcSnap.solBalance.toFixed(4)),
      priceUsd: solPrice.priceUsd,
      valueUsd: Number(solValueUsd.toFixed(2)),
      change24hPct: solPrice.change24hPct !== null ? Number(solPrice.change24hPct.toFixed(2)) : null,
      unrealizedPnlUsd: Number(solChange24hUsd.toFixed(2)),
      realizedPnlUsd: null,
    })

    for (const h of prioritized) {
      const priceInfo = priceChangeMap.get(h.mint)
      const meta = tokenMetaMap.get(h.mint)
      if (!priceInfo || priceInfo.priceUsd <= 0) continue
      const valueUsd = h.uiAmount * priceInfo.priceUsd
      if (valueUsd < 0.01) continue
      const ch = priceInfo.change24hPct
      const delta24h =
        ch !== null && ch > -99.5 ? valueUsd - valueUsd / (1 + ch / 100) : 0
      holdings.push({
        mint: h.mint,
        symbol: meta?.symbol ?? h.mint.slice(0, 5),
        name: meta?.name ?? 'SPL Token',
        imageUrl: meta?.image_url ?? null,
        balance: Number(h.uiAmount.toFixed(4)),
        priceUsd: priceInfo.priceUsd,
        valueUsd: Number(valueUsd.toFixed(2)),
        change24hPct: ch !== null ? Number(ch.toFixed(2)) : null,
        unrealizedPnlUsd: Number(delta24h.toFixed(2)),
        realizedPnlUsd: null,
      })
    }

    holdings.sort((a, b) => b.valueUsd - a.valueUsd)
    const topHoldings = holdings.slice(0, 15)
    const totalValueUsd = Number(
      topHoldings.reduce((acc, item) => acc + item.valueUsd, 0).toFixed(2),
    )
    const change24hUsd = Number(
      topHoldings.reduce((acc, item) => acc + (item.unrealizedPnlUsd ?? 0), 0).toFixed(2),
    )
    const prevValue = totalValueUsd - change24hUsd
    const change24hPct =
      prevValue > 0 ? Number(((change24hUsd / prevValue) * 100).toFixed(2)) : solPrice.change24hPct

    const movers = topHoldings
      .filter((h) => h.change24hPct !== null)
      .sort((a, b) => Math.abs(b.change24hPct ?? 0) - Math.abs(a.change24hPct ?? 0))
    const topMoverItem = movers[0] ?? null

    const recentTrades: WalletTrade[] = rpcSnap.recentSignatures.slice(0, 6).map((sig) => ({
      signature: sig.signature,
      timestamp: sig.blockTime
        ? new Date(sig.blockTime * 1000).toISOString()
        : new Date().toISOString(),
      kind: sig.err ? 'Failed Tx' : 'On-Chain Activity',
      summary: `${sig.signature.slice(0, 8)}…${sig.signature.slice(-6)}`,
      tokenSymbol: 'SOL',
      amountUsd: null,
      explorerUrl: `https://explorer.solana.com/tx/${sig.signature}`,
    }))

    const pulse: WalletPulseResponse = {
      address: walletAddress,
      resolvedFromDomain,
      primarySkrDomain,
      network: 'solana-mainnet',
      readOnlyLabel: 'Live Mainnet Read-Only',
      dataSource: 'coingecko-public-fallback',
      pnlMode: 'live-24h-mark-to-market',
      totalValueUsd,
      solBalance: Number(rpcSnap.solBalance.toFixed(4)),
      solPriceUsd: solPrice.priceUsd,
      realizedPnlUsd: null,
      unrealizedPnlUsd: change24hUsd,
      change24hUsd,
      change24hPct,
      topMover: topMoverItem
        ? {
            symbol: topMoverItem.symbol,
            mint: topMoverItem.mint,
            change24hPct: topMoverItem.change24hPct ?? 0,
            priceUsd: topMoverItem.priceUsd,
          }
        : null,
      holdings: topHoldings,
      recentTrades,
      skr,
      fetchedAt: new Date().toISOString(),
      attribution: COINGECKO_ATTRIBUTION,
    }

    this.cache.set(cacheKey, pulse, 30_000)
    return pulse
  }

  private tryParseAnalystWallet(params: {
    walletAddress: string
    resolvedFromDomain: string | null
    primarySkrDomain: string | null
    pnlRes: Record<string, unknown> | null
    balRes: Record<string, unknown> | null
    tradesRes: Record<string, unknown> | null
    solPrice: { priceUsd: number; change24hPct: number | null }
    skr: SkrOverview
  }): WalletPulseResponse | null {
    const balData = (params.balRes as { data?: Array<{ attributes?: Record<string, unknown> }> } | null)
      ?.data
    if (!Array.isArray(balData) || balData.length === 0) return null

    const pnlAttr = (
      params.pnlRes as { data?: { attributes?: Record<string, unknown> } } | null
    )?.data?.attributes

    const holdings: TokenHolding[] = balData
      .map((entry) => {
        const a = entry.attributes ?? {}
        const mint = String(a.token_address ?? a.address ?? '')
        const symbol = String(a.symbol ?? mint.slice(0, 5))
        const balance = parseNum(a.balance ?? a.amount) ?? 0
        const priceUsd = parseNum(a.price_usd) ?? 0
        const valueUsd = parseNum(a.value_usd ?? a.balance_usd) ?? balance * priceUsd
        const change24hPct = parseNum(a.price_change_percentage_24h)
        return {
          mint: mint || SOL_MINT,
          symbol,
          name: String(a.name ?? symbol),
          imageUrl: typeof a.image_url === 'string' ? a.image_url : null,
          balance: Number(balance.toFixed(4)),
          priceUsd,
          valueUsd: Number(valueUsd.toFixed(2)),
          change24hPct,
          unrealizedPnlUsd: parseNum(a.unrealized_pnl_usd),
          realizedPnlUsd: parseNum(a.realized_pnl_usd),
        }
      })
      .filter((h) => h.valueUsd > 0.01)
      .sort((a, b) => b.valueUsd - a.valueUsd)
      .slice(0, 15)

    const totalValueUsd = Number(
      holdings.reduce((sum, h) => sum + h.valueUsd, 0).toFixed(2),
    )
    const realizedPnlUsd = parseNum(pnlAttr?.realized_pnl_usd) ?? 0
    const unrealizedPnlUsd = parseNum(pnlAttr?.unrealized_pnl_usd) ?? 0
    const solHolding = holdings.find((h) => h.symbol.toUpperCase() === 'SOL')
    const movers = holdings
      .filter((h) => h.change24hPct !== null)
      .sort((a, b) => Math.abs(b.change24hPct ?? 0) - Math.abs(a.change24hPct ?? 0))

    const tradesRaw = (
      params.tradesRes as { data?: Array<{ attributes?: Record<string, unknown> }> } | null
    )?.data ?? []
    const recentTrades: WalletTrade[] = tradesRaw.slice(0, 6).map((t) => {
      const a = t.attributes ?? {}
      const sig = String(a.tx_hash ?? a.signature ?? '')
      return {
        signature: sig,
        timestamp: String(a.block_timestamp ?? new Date().toISOString()),
        kind: String(a.kind ?? 'swap'),
        summary: `${String(a.kind ?? 'swap').toUpperCase()} ${String(a.token_symbol ?? '')}`.trim(),
        tokenSymbol: typeof a.token_symbol === 'string' ? a.token_symbol : null,
        amountUsd: parseNum(a.volume_in_usd ?? a.amount_usd),
        explorerUrl: sig ? `https://explorer.solana.com/tx/${sig}` : 'https://explorer.solana.com',
      }
    })

    return {
      address: params.walletAddress,
      resolvedFromDomain: params.resolvedFromDomain,
      primarySkrDomain: params.primarySkrDomain,
      network: 'solana-mainnet',
      readOnlyLabel: 'Live Mainnet Read-Only',
      dataSource: 'coingecko-analyst',
      pnlMode: 'analyst',
      totalValueUsd,
      solBalance: solHolding?.balance ?? 0,
      solPriceUsd: params.solPrice.priceUsd,
      realizedPnlUsd: Number(realizedPnlUsd.toFixed(2)),
      unrealizedPnlUsd: Number(unrealizedPnlUsd.toFixed(2)),
      change24hUsd: Number(unrealizedPnlUsd.toFixed(2)),
      change24hPct:
        totalValueUsd > 0 ? Number(((unrealizedPnlUsd / totalValueUsd) * 100).toFixed(2)) : null,
      topMover: movers[0]
        ? {
            symbol: movers[0].symbol,
            mint: movers[0].mint,
            change24hPct: movers[0].change24hPct ?? 0,
            priceUsd: movers[0].priceUsd,
          }
        : null,
      holdings,
      recentTrades,
      skr: params.skr,
      fetchedAt: new Date().toISOString(),
      attribution: COINGECKO_ATTRIBUTION,
    }
  }

  public async evaluateAlerts(rules: AlertRuleInput[]): Promise<{
    evaluatedAt: string
    dataSource: DataSourceMode
    triggered: EvaluatedAlert[]
    results: EvaluatedAlert[]
    attribution: typeof COINGECKO_ATTRIBUTION
  }> {
    const activeRules = rules.filter((r) => r.enabled).slice(0, 20)
    const distinctMints = Array.from(new Set(activeRules.map((r) => r.mint)))
    const snapshots = new Map<
      string,
      { priceUsd: number | null; change24hPct: number | null; top10HolderPct: number | null }
    >()

    await Promise.all(
      distinctMints.map(async (mint) => {
        const cacheKey = `alert:snap:${mint}:${this.getMode()}`
        const cached = this.cache.get<{
          priceUsd: number | null
          change24hPct: number | null
          top10HolderPct: number | null
        }>(cacheKey)
        if (cached) {
          snapshots.set(mint, cached)
          return
        }

        const [tokenRes, infoRes] = await Promise.all([
          this.fetchOnchain<{
            data?: {
              attributes?: {
                price_usd?: string
              }
            }
            included?: Array<{
              type?: string
              attributes?: {
                price_change_percentage?: { h24?: string }
              }
            }>
          }>(`/networks/solana/tokens/${mint}?include=top_pools`, 30_000),
          this.fetchOnchain<{
            data?: {
              attributes?: {
                holders?: {
                  distribution_percentage?: { top_10?: string }
                }
              }
            }
          }>(`/networks/solana/tokens/${mint}/info`, 60_000),
        ])

        let priceUsd = parseNum(tokenRes.data?.data?.attributes?.price_usd)
        const topPoolInc = tokenRes.data?.included?.find((i) => i.type === 'pool')
        let change24hPct = parseNum(topPoolInc?.attributes?.price_change_percentage?.h24)

        if (priceUsd === null && mint === SOL_MINT) {
          const sol = await this.fetchSolPrice()
          priceUsd = sol.priceUsd
          change24hPct = sol.change24hPct
        }

        const top10HolderPct = parseNum(
          infoRes.data?.data?.attributes?.holders?.distribution_percentage?.top_10,
        )
        const snap = { priceUsd, change24hPct, top10HolderPct }
        this.cache.set(cacheKey, snap, 15_000)
        snapshots.set(mint, snap)
      }),
    )

    const results: EvaluatedAlert[] = activeRules.map((rule) => {
      const snap = snapshots.get(rule.mint) ?? {
        priceUsd: null,
        change24hPct: null,
        top10HolderPct: null,
      }
      return evaluateSingleRule(rule, snap)
    })

    return {
      evaluatedAt: new Date().toISOString(),
      dataSource: this.getMode(),
      triggered: results.filter((r) => r.triggered),
      results,
      attribution: COINGECKO_ATTRIBUTION,
    }
  }
}

export function evaluateSingleRule(
  rule: AlertRuleInput,
  snap: {
    priceUsd: number | null
    change24hPct: number | null
    top10HolderPct: number | null
  },
): EvaluatedAlert {
  let triggered = false
  let currentValue: number | null = null
  let title = `${rule.symbol} Guardrail Checked`
  let body = 'No threshold breached.'

  if (rule.type === 'price_above') {
    currentValue = snap.priceUsd
    if (snap.priceUsd !== null && snap.priceUsd >= rule.threshold) {
      triggered = true
      title = `Profit Target Hit: ${rule.symbol} >= $${rule.threshold}`
      body = `Live CoinGecko price is $${formatPrice(snap.priceUsd)}. Tap Exit to USDC to see what selling costs, then sign.`
    }
  } else if (rule.type === 'price_below') {
    currentValue = snap.priceUsd
    if (snap.priceUsd !== null && snap.priceUsd <= rule.threshold) {
      triggered = true
      title = `Stop-Loss Alert: ${rule.symbol} <= $${rule.threshold}`
      body = `Live CoinGecko price dropped to $${formatPrice(snap.priceUsd)}. Tap Exit to USDC or Inspect Shield.`
    }
  } else if (rule.type === 'change_24h_abs') {
    currentValue = snap.change24hPct
    if (snap.change24hPct !== null && Math.abs(snap.change24hPct) >= rule.threshold) {
      triggered = true
      const dir = snap.change24hPct >= 0 ? `+${snap.change24hPct.toFixed(2)}%` : `${snap.change24hPct.toFixed(2)}%`
      title = `Volatility Spike: ${rule.symbol} ${dir} (24h)`
      body = `${rule.symbol} moved ${dir} in 24h (threshold ${rule.threshold}%). Tap Exit to USDC to check your exit cost.`
    }
  } else if (rule.type === 'top10_holder_pct') {
    currentValue = snap.top10HolderPct
    if (snap.top10HolderPct !== null && snap.top10HolderPct >= rule.threshold) {
      triggered = true
      title = `Whale Concentration Risk: ${rule.symbol}`
      body = `Top 10 holders control ${snap.top10HolderPct.toFixed(1)}% (>= ${rule.threshold}%). Review Token Shield.`
    }
  }

  return {
    ruleId: rule.id,
    mint: rule.mint,
    symbol: rule.symbol,
    type: rule.type,
    threshold: rule.threshold,
    triggered,
    currentValue,
    livePriceUsd: snap.priceUsd,
    change24hPct: snap.change24hPct,
    top10HolderPct: snap.top10HolderPct,
    title,
    body,
  }
}

function formatPrice(p: number): string {
  if (p >= 1) return p.toFixed(2)
  if (p >= 0.01) return p.toFixed(4)
  return p.toFixed(6)
}
