import { ed25519 } from '@noble/curves/ed25519'
import { describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { TtlCache } from '../src/cache.js'
import { evaluateSingleRule } from '../src/coingecko.js'
import { computeShieldScore } from '../src/shield.js'
import {
  SKR_MINT,
  isValidSolanaAddress,
  verifyEd25519Signature,
} from '../src/solana.js'

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

function encodeBase58(bytes: Uint8Array): string {
  const digits = [0]
  for (const byte of bytes) {
    let carry = byte
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8
      digits[j] = carry % 58
      carry = (carry / 58) | 0
    }
    while (carry > 0) {
      digits.push(carry % 58)
      carry = (carry / 58) | 0
    }
  }
  let out = ''
  for (const b of bytes) {
    if (b === 0) out += '1'
    else break
  }
  for (let i = digits.length - 1; i >= 0; i--) {
    out += BASE58_ALPHABET[digits[i]]
  }
  return out
}

describe('PocketPulse Backend Core', () => {
  it('validates Solana Base58 addresses strictly', () => {
    expect(isValidSolanaAddress(SKR_MINT)).toBe(true)
    expect(isValidSolanaAddress('86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY')).toBe(true)
    expect(isValidSolanaAddress('not-a-solana-address')).toBe(false)
    expect(isValidSolanaAddress('0OIl')).toBe(false)
  })

  it('verifies Ed25519 SIWS signatures in raw 64-byte and MWA signed_payload formats', () => {
    const privKey = ed25519.utils.randomPrivateKey()
    const pubKey = ed25519.getPublicKey(privKey)
    const address = encodeBase58(pubKey)
    const message = 'PocketPulse SIWS verification nonce=abc123'
    const msgBytes = new TextEncoder().encode(message)
    const sig = ed25519.sign(msgBytes, privKey)

    // Raw 64-byte base64 signature
    expect(
      verifyEd25519Signature({
        address,
        message,
        signature: Buffer.from(sig).toString('base64'),
        encoding: 'base64',
      }),
    ).toBe(true)

    // MWA signed_payload (message || signature)
    const mwaPayload = new Uint8Array(msgBytes.length + sig.length)
    mwaPayload.set(msgBytes, 0)
    mwaPayload.set(sig, msgBytes.length)
    expect(
      verifyEd25519Signature({
        address,
        message,
        signature: Buffer.from(mwaPayload).toString('base64'),
        encoding: 'base64',
      }),
    ).toBe(true)

    // Tampered message must fail
    expect(
      verifyEd25519Signature({
        address,
        message: `${message}!`,
        signature: Buffer.from(sig).toString('base64'),
        encoding: 'base64',
      }),
    ).toBe(false)
  })

  it('computes deterministic Pocket Shield grades A through F', () => {
    const clean = computeShieldScore({
      mintAuthority: 'no',
      freezeAuthority: 'no',
      isHoneypot: 'no',
      top10Pct: 22,
      liquidityUsd: 2_500_000,
      gtScore: 88,
    })
    expect(clean.grade).toBe('A')
    expect(clean.gradeScore).toBeGreaterThanOrEqual(85)

    const risky = computeShieldScore({
      mintAuthority: 'yes',
      freezeAuthority: 'yes',
      isHoneypot: 'yes',
      top10Pct: 89,
      liquidityUsd: 5_000,
      gtScore: 20,
    })
    expect(risky.grade).toBe('F')
    expect(risky.gradeScore).toBeLessThan(40)
  })

  it('evaluates guardrail alert rules accurately', () => {
    const hit = evaluateSingleRule(
      {
        id: 'r1',
        mint: SKR_MINT,
        symbol: 'SKR',
        type: 'price_above',
        threshold: 0.005,
        enabled: true,
      },
      { priceUsd: 0.0082, change24hPct: 8.2, top10HolderPct: 61.5 },
    )
    expect(hit.triggered).toBe(true)
    expect(hit.title).toContain('Profit Target Hit')

    const whaleHit = evaluateSingleRule(
      {
        id: 'r2',
        mint: SKR_MINT,
        symbol: 'SKR',
        type: 'top10_holder_pct',
        threshold: 50,
        enabled: true,
      },
      { priceUsd: 0.0082, change24hPct: 1.1, top10HolderPct: 61.5 },
    )
    expect(whaleHit.triggered).toBe(true)
    expect(whaleHit.title).toContain('Whale Concentration Risk')

    const miss = evaluateSingleRule(
      {
        id: 'r3',
        mint: SKR_MINT,
        symbol: 'SKR',
        type: 'price_below',
        threshold: 0.001,
        enabled: true,
      },
      { priceUsd: 0.0082, change24hPct: 1.1, top10HolderPct: 61.5 },
    )
    expect(miss.triggered).toBe(false)
  })

  it('expires cached entries after TTL', async () => {
    const cache = new TtlCache()
    cache.set('k1', { ok: true }, 20)
    expect(cache.get('k1')).toEqual({ ok: true })
    await new Promise((r) => setTimeout(r, 35))
    expect(cache.get('k1')).toBeNull()
  })

  it('serves health, presets, and rejects invalid SIWS signatures over HTTP', async () => {
    const app = createApp(() => ({}))
    const healthRes = await app.request('/api/v1/health')
    expect(healthRes.status).toBe(200)
    const healthJson = (await healthRes.json()) as { status: string; mode: string }
    expect(healthJson.status).toBe('ok')
    expect(healthJson.mode).toBe('coingecko-public-fallback')

    const presetsRes = await app.request('/api/v1/presets')
    expect(presetsRes.status).toBe(200)
    const presetsJson = (await presetsRes.json()) as { wallets: unknown[]; tokens: unknown[] }
    expect(presetsJson.wallets.length).toBeGreaterThanOrEqual(2)
    expect(presetsJson.tokens.length).toBeGreaterThanOrEqual(4)

    const iconRes = await app.request('/favicon.ico')
    expect(iconRes.status).toBe(200)
    expect(iconRes.headers.get('content-type')).toBe('image/png')

    const badSgt = await app.request('/api/v1/seeker/verify-sgt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        address: '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY',
        message: 'test',
        signature: Buffer.alloc(64, 1).toString('base64'),
      }),
    })
    expect(badSgt.status).toBe(401)
  })

  it('serves Digital Asset Links for the MWA identity URI', async () => {
    const app = createApp()
    const res = await app.request('/.well-known/assetlinks.json')
    expect(res.status).toBe(200)
    const body = (await res.json()) as Array<{ relation: string[]; target: { package_name: string; sha256_cert_fingerprints: string[] } }>
    expect(body[0].relation).toContain('delegate_permission/common.handle_all_urls')
    expect(body[0].target.package_name).toBe('com.pocketpulse.solana')
    expect(body[0].target.sha256_cert_fingerprints[0]).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/)
  })

  it('enforces deterministic input guards on exit quote and alert evaluation routes', async () => {
    const app = createApp(() => ({}))

    const usdcSelf = await app.request(
      '/api/v1/exit/quote?mint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v&usd=25',
    )
    expect(usdcSelf.status).toBe(400)

    const hugeUsd = await app.request(`/api/v1/exit/quote?mint=${SKR_MINT}&usd=2000000`)
    expect(hugeUsd.status).toBe(400)

    const hugeAmount = await app.request(`/api/v1/exit/quote?mint=${SKR_MINT}&amount=1e21`)
    expect(hugeAmount.status).toBe(400)

    const badUser = await app.request(`/api/v1/exit/quote?mint=${SKR_MINT}&usd=25&user=bad-key`)
    expect(badUser.status).toBe(400)

    const invalidAlerts = await app.request('/api/v1/alerts/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rules: [
          { id: 'r1', mint: SKR_MINT, symbol: '', type: 'price_above', threshold: 1, enabled: true },
          { id: 'r2', mint: SKR_MINT, symbol: 'SKR', type: 'invalid_type', threshold: 1, enabled: true },
          { id: 'r3', mint: SKR_MINT, symbol: 'SKR', type: 'price_above', threshold: -5, enabled: true },
        ],
      }),
    })
    expect(invalidAlerts.status).toBe(200)
    const alertJson = (await invalidAlerts.json()) as { results: unknown[]; triggered: unknown[] }
    expect(alertJson.results).toHaveLength(0)
    expect(alertJson.triggered).toHaveLength(0)
  })
})
