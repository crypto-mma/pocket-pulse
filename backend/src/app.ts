import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { SlidingWindowRateLimiter, TtlCache } from './cache.js'
import {
  COINGECKO_ATTRIBUTION,
  CURATED_MAINNET_PRESETS,
  CoinGeckoProxyService,
  FEATURED_TOKENS,
} from './coingecko.js'
import {
  USDC_MINT,
  assessExitQuote,
  buildJupiterSwapTransaction,
  fetchJupiterQuote,
  fetchMintDecimalsRpc,
  fetchWalletTokenBalance,
  simulateSwap,
  QUOTE_TTL_MS,
  type ExitSimulation,
  toBaseUnits,
  type ExitQuoteResponse,
} from './exit.js'
import { POCKETPULSE_ICON_PNG_BASE64 } from './icon.js'
import {
  DEFAULT_MAINNET_RPC,
  isValidSolanaAddress,
  lookupPrimarySkrDomainServer,
  resolveSkrDomainServer,
  verifyEd25519Signature,
  verifySeekerGenesisTokenServer,
} from './solana.js'
import type {
  AlertRuleInput,
  AlertRuleType,
  BackendEnv,
  VerifySgtRequest,
  VerifySgtResponse,
} from './types.js'

const VALID_ALERT_RULE_TYPES = new Set<AlertRuleType>([
  'price_above',
  'price_below',
  'change_24h_abs',
  'top10_holder_pct',
])

export function createApp(getEnv: () => BackendEnv = () => process.env as BackendEnv) {
  const app = new Hono()
  const cache = new TtlCache()
  const rateLimiter = new SlidingWindowRateLimiter(120, 60_000)
  const cg = new CoinGeckoProxyService(cache, getEnv)

  app.use('*', cors())

  app.use('/api/*', async (c, next) => {
    const ip =
      c.req.header('cf-connecting-ip') ??
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
      'local'
    const check = rateLimiter.allow(ip)
    c.header('X-RateLimit-Remaining', String(check.remaining))
    if (!check.allowed) {
      c.header('Retry-After', String(check.retryAfterSec))
      return c.json({ error: 'Rate limit exceeded. Please retry shortly.' }, 429)
    }
    await next()
  })

  app.get('/favicon.ico', () => {
    const bytes = Uint8Array.from(atob(POCKETPULSE_ICON_PNG_BASE64), (ch) => ch.charCodeAt(0))
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400',
      },
    })
  })

  app.get('/icon.png', () => {
    const bytes = Uint8Array.from(atob(POCKETPULSE_ICON_PNG_BASE64), (ch) => ch.charCodeAt(0))
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400',
      },
    })
  })

  // Digital Asset Links for the MWA identity URI (https://pocketpulse-api.vercel.app).
  // Wallets verify that the calling Android package is signed by this certificate
  // before marking the dApp identity as verified.
  app.get('/.well-known/assetlinks.json', (c) => {
    c.header('Cache-Control', 'public, max-age=3600')
    return c.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'com.pocketpulse.solana',
          sha256_cert_fingerprints: [
            '1A:28:42:61:79:60:4A:54:46:45:F1:8F:3B:D2:60:AA:E4:42:D2:2B:28:5F:6F:9C:34:42:57:81:C7:33:ED:8B',
          ],
        },
      },
    ])
  })

  app.get('/', (c) =>
    c.json({
      service: 'PocketPulse CoinGecko Proxy API',
      status: 'ok',
      mode: cg.getMode(),
      attribution: COINGECKO_ATTRIBUTION,
      endpoints: [
        'GET /api/v1/health',
        'GET /api/v1/presets',
        'GET /api/v1/wallet/:addr/pulse',
        'GET /api/v1/token/:mint/shield',
        'GET /api/v1/skr/overview',
        'GET /api/v1/skr/resolve/:domain',
        'GET /api/v1/skr/reverse/:addr',
        'GET /api/v1/exit/quote?mint=&usd=|amount=&user=',
        'POST /api/v1/alerts/evaluate',
        'POST /api/v1/seeker/verify-sgt',
      ],
    }),
  )

  app.get('/api/v1/health', (c) =>
    c.json({
      status: 'ok',
      service: 'pocketpulse-proxy',
      mode: cg.getMode(),
      cacheEntries: cache.size(),
      timestamp: new Date().toISOString(),
    }),
  )

  app.get('/api/v1/presets', (c) => {
    c.header('Cache-Control', 'public, max-age=300')
    return c.json({
      wallets: CURATED_MAINNET_PRESETS,
      tokens: FEATURED_TOKENS,
      attribution: COINGECKO_ATTRIBUTION,
    })
  })

  app.get('/api/v1/skr/overview', async (c) => {
    const data = await cg.getSkrOverview()
    c.header('Cache-Control', 'public, max-age=30')
    return c.json({ ...data, attribution: COINGECKO_ATTRIBUTION })
  })

  app.get('/api/v1/skr/resolve/:domain', async (c) => {
    const raw = c.req.param('domain').trim()
    if (!raw || raw.length > 64) {
      return c.json({ error: 'Invalid .skr domain name.' }, 400)
    }
    const cacheKey = `skr:resolve:${raw.toLowerCase()}`
    const cached = cache.get<Record<string, unknown>>(cacheKey)
    if (cached) {
      return c.json(cached)
    }
    try {
      const resolved = await resolveSkrDomainServer(raw, getEnv().SOLANA_MAINNET_RPC_URL)
      cache.set(cacheKey, resolved, 300_000)
      c.header('Cache-Control', 'public, max-age=300')
      return c.json(resolved)
    } catch (err) {
      return c.json(
        {
          domain: raw,
          resolved: false,
          owner: null,
          error: err instanceof Error ? err.message : 'Unable to resolve .skr domain',
        },
        400,
      )
    }
  })

  app.get('/api/v1/skr/reverse/:addr', async (c) => {
    const addr = c.req.param('addr').trim()
    if (!isValidSolanaAddress(addr)) {
      return c.json({ error: 'Invalid Solana address.' }, 400)
    }
    const domain = await lookupPrimarySkrDomainServer(addr, getEnv().SOLANA_MAINNET_RPC_URL)
    return c.json({ address: addr, primarySkrDomain: domain })
  })

  app.get('/api/v1/wallet/:addr/pulse', async (c) => {
    const raw = c.req.param('addr').trim()
    let targetAddress = raw
    let resolvedFromDomain: string | null = null

    if (raw.toLowerCase().endsWith('.skr')) {
      try {
        const res = await resolveSkrDomainServer(raw, getEnv().SOLANA_MAINNET_RPC_URL)
        if (!res.resolved || !res.owner) {
          return c.json({ error: `Domain "${raw}" is not registered on Solana.` }, 404)
        }
        targetAddress = res.owner
        resolvedFromDomain = res.domain
      } catch (err) {
        return c.json(
          { error: err instanceof Error ? err.message : 'Failed to resolve .skr domain' },
          400,
        )
      }
    }

    if (!isValidSolanaAddress(targetAddress)) {
      return c.json({ error: 'Invalid Solana address or .skr domain.' }, 400)
    }

    const pulse = await cg.getWalletPulse(targetAddress, resolvedFromDomain)
    c.header('Cache-Control', 'public, max-age=30')
    return c.json(pulse)
  })

  app.get('/api/v1/token/:mint/shield', async (c) => {
    const mint = c.req.param('mint').trim()
    if (!isValidSolanaAddress(mint)) {
      return c.json({ error: 'Invalid Solana token mint address.' }, 400)
    }
    const shield = await cg.getTokenShield(mint)
    c.header('Cache-Control', 'public, max-age=30')
    return c.json(shield)
  })

  // Exit to USDC: Jupiter route checked against CoinGecko's aggregated market price
  // (falling back to CoinGecko onchain price if needed).
  // Query: mint, and either usd (USD value to sell) or amount (UI token amount);
  // optional user (wallet pubkey) to also receive an unsigned swap transaction.
  app.get('/api/v1/exit/quote', async (c) => {
    const mint = (c.req.query('mint') ?? '').trim()
    const user = (c.req.query('user') ?? '').trim()
    const usd = Number(c.req.query('usd') ?? '')
    const amount = Number(c.req.query('amount') ?? '')
    const slippageBps = Math.min(500, Math.max(10, Math.round(Number(c.req.query('slippageBps') ?? '100')) || 100))

    if (!isValidSolanaAddress(mint)) {
      return c.json({ error: 'Invalid Solana token mint address.' }, 400)
    }
    if (mint === USDC_MINT) {
      return c.json({ error: 'This token is already USDC.' }, 400)
    }
    if (user && !isValidSolanaAddress(user)) {
      return c.json({ error: 'Invalid wallet address.' }, 400)
    }
    const hasUsd = Number.isFinite(usd) && usd > 0
    const hasAmount = Number.isFinite(amount) && amount > 0
    if (!hasUsd && !hasAmount) {
      return c.json({ error: 'Provide a positive "usd" or "amount".' }, 400)
    }
    if (hasUsd && usd > 1_000_000) {
      return c.json({ error: 'Exit size too large for a quote.' }, 400)
    }
    if (hasAmount && amount > 1e12) {
      return c.json({ error: 'Exit amount too large for a quote.' }, 400)
    }

    const rpcUrl = getEnv().SOLANA_MAINNET_RPC_URL?.trim() || DEFAULT_MAINNET_RPC
    const [basics, walletBalance] = await Promise.all([
      cg.getTokenMarketBasics(mint),
      user ? fetchWalletTokenBalance(rpcUrl, user, mint) : Promise.resolve(null),
    ])
    const decimals = basics.decimals ?? (await fetchMintDecimalsRpc(rpcUrl, mint))
    if (decimals === null) {
      return c.json({ error: 'Could not read this token\'s decimals; cannot size the exit.' }, 404)
    }
    let amountIn = hasAmount ? amount : 0
    if (!hasAmount) {
      if (!basics.priceUsd || basics.priceUsd <= 0) {
        return c.json({ error: 'CoinGecko has no price for this token; enter a token amount instead.' }, 404)
      }
      amountIn = usd / basics.priceUsd
    }
    const amountBase = toBaseUnits(amountIn, decimals)
    if (amountBase <= 0n) {
      return c.json({ error: 'Exit amount rounds to zero.' }, 400)
    }

    let quote
    try {
      quote = await fetchJupiterQuote({ inputMint: mint, amountBaseUnits: amountBase, slippageBps })
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : 'No route' }, 502)
    }

    const assessment = assessExitQuote({
      quote,
      inputDecimals: decimals,
      referencePriceUsd: basics.priceUsd,
      change24hPct: basics.change24hPct,
      symbol: basics.symbol,
    })

    let swapTransaction: string | null = null
    let lastValidBlockHeight: number | null = null
    let simulation: ExitSimulation | null = null
    if (user) {
      try {
        const built = await buildJupiterSwapTransaction(quote, user)
        swapTransaction = built.swapTransaction
        lastValidBlockHeight = built.lastValidBlockHeight
      } catch (err) {
        return c.json({ error: err instanceof Error ? err.message : 'Swap build failed' }, 502)
      }
      const needed = Number(quote.inAmount) / 10 ** decimals
      simulation =
        walletBalance !== null && walletBalance + 1e-12 < needed
          ? {
              ok: false,
              message: `This wallet holds ${walletBalance.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${basics.symbol} on mainnet; this exit needs ${needed.toLocaleString('en-US', { maximumFractionDigits: 4 })}. Signing proves the flow, but the swap cannot settle.`,
            }
          : await simulateSwap(rpcUrl, swapTransaction, basics.symbol)
    }

    const amountInUi = Number(quote.inAmount) / 10 ** decimals
    const now = Date.now()
    const response: ExitQuoteResponse = {
      ...assessment,
      mint,
      symbol: basics.symbol,
      name: basics.name,
      amountIn: amountInUi,
      amountInBaseUnits: quote.inAmount,
      valueAtReferenceUsd: basics.priceUsd !== null ? basics.priceUsd * amountInUi : null,
      change24hPct: basics.change24hPct,
      liquidityUsd: basics.liquidityUsd,
      routeLabels: Array.from(
        new Set(quote.routePlan.map((r) => r.swapInfo?.label).filter((l): l is string => !!l)),
      ),
      slippageBps,
      swapTransaction,
      lastValidBlockHeight,
      userPublicKey: user || null,
      walletBalance,
      simulation,
      network: 'solana-mainnet',
      referenceKind: basics.referenceKind,
      referenceSource: basics.dataSource,
      routeSource: 'jupiter-lite-api',
      quotedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + QUOTE_TTL_MS).toISOString(),
      attribution: 'Reference price: Data by CoinGecko API (https://www.coingecko.com/en/api). Route: Jupiter.',
    }
    c.header('Cache-Control', 'no-store')
    return c.json(response)
  })

  app.post('/api/v1/alerts/evaluate', async (c) => {
    let body: { rules?: AlertRuleInput[] }
    try {
      body = (await c.req.json()) as { rules?: AlertRuleInput[] }
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400)
    }

    if (!Array.isArray(body.rules)) {
      return c.json({ error: 'Missing "rules" array in request body.' }, 400)
    }

    const validRules = body.rules.filter(
      (r) =>
        r &&
        typeof r.id === 'string' &&
        typeof r.symbol === 'string' &&
        r.symbol.trim().length > 0 &&
        typeof r.mint === 'string' &&
        isValidSolanaAddress(r.mint) &&
        VALID_ALERT_RULE_TYPES.has(r.type) &&
        typeof r.threshold === 'number' &&
        Number.isFinite(r.threshold) &&
        r.threshold > 0,
    )

    const result = await cg.evaluateAlerts(validRules)
    return c.json(result)
  })

  app.post('/api/v1/seeker/verify-sgt', async (c) => {
    let body: VerifySgtRequest
    try {
      body = (await c.req.json()) as VerifySgtRequest
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400)
    }

    const { address, message, signature, encoding } = body
    if (!address || !message || !signature) {
      return c.json({ error: 'address, message, and signature are required.' }, 400)
    }
    if (!isValidSolanaAddress(address)) {
      return c.json({ error: 'Invalid Solana wallet address.' }, 400)
    }

    const signatureValid = verifyEd25519Signature({
      address,
      message,
      signature,
      encoding: encoding ?? 'base64',
    })

    if (!signatureValid) {
      return c.json(
        {
          verified: false,
          signatureValid: false,
          address,
          error: 'Ed25519 SIWS signature verification failed.',
        },
        401,
      )
    }

    const cacheKey = `sgt:status:${address}`
    let sgtInfo = cache.get<{
      hasSgt: boolean
      sgtCount: number
      sgtMemberNumbers: string[]
      primarySkrDomain: string | null
    }>(cacheKey)

    if (!sgtInfo) {
      const [sgt, primarySkrDomain] = await Promise.all([
        verifySeekerGenesisTokenServer(address, getEnv().SOLANA_MAINNET_RPC_URL),
        lookupPrimarySkrDomainServer(address, getEnv().SOLANA_MAINNET_RPC_URL),
      ])
      sgtInfo = { ...sgt, primarySkrDomain }
      cache.set(cacheKey, sgtInfo, 300_000)
    }

    const response: VerifySgtResponse = {
      verified: true,
      signatureValid: true,
      address,
      hasSgt: sgtInfo.hasSgt,
      sgtCount: sgtInfo.sgtCount,
      sgtMemberNumbers: sgtInfo.sgtMemberNumbers,
      primarySkrDomain: sgtInfo.primarySkrDomain,
      tier: sgtInfo.hasSgt ? 'seeker-verified' : 'standard',
      guardrailSlotLimit: sgtInfo.hasSgt ? 10 : 3,
      label: sgtInfo.hasSgt
        ? 'Seeker Verified (SGT Holder)'
        : 'Verified Wallet (Standard / Emulator)',
      verifiedAt: new Date().toISOString(),
    }

    return c.json(response)
  })

  return app
}

const defaultApp = createApp(() => ({
  COINGECKO_API_KEY: process.env.COINGECKO_API_KEY,
  SOLANA_MAINNET_RPC_URL: process.env.SOLANA_MAINNET_RPC_URL,
}))

export default defaultApp

