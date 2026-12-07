import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { SlidingWindowRateLimiter, TtlCache } from './cache.js'
import {
  COINGECKO_ATTRIBUTION,
  CURATED_MAINNET_PRESETS,
  CoinGeckoProxyService,
  FEATURED_TOKENS,
} from './coingecko.js'
import { POCKETPULSE_ICON_PNG_BASE64 } from './icon.js'
import {
  isValidSolanaAddress,
  lookupPrimarySkrDomainServer,
  resolveSkrDomainServer,
  verifyEd25519Signature,
  verifySeekerGenesisTokenServer,
} from './solana.js'
import type { AlertRuleInput, BackendEnv, VerifySgtRequest, VerifySgtResponse } from './types.js'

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
        typeof r.mint === 'string' &&
        isValidSolanaAddress(r.mint) &&
        typeof r.threshold === 'number' &&
        Number.isFinite(r.threshold),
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

