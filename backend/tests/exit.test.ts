import { describe, expect, it } from 'vitest'
import { assessExitQuote, toBaseUnits } from '../src/exit.js'

const quote = (inAmount: string, outAmount: string, min = outAmount, impact = '0.001') => ({
  inAmount,
  outAmount,
  otherAmountThreshold: min,
  priceImpactPct: impact,
})

describe('Exit to USDC execution cost vs CoinGecko', () => {
  it('calls a route costing <=2% of CoinGecko value fair', () => {
    // 100 tokens (6 dp) -> 99.5 USDC, CoinGecko says $1.00
    const a = assessExitQuote({
      quote: quote('100000000', '99500000', '98500000'),
      inputDecimals: 6,
      referencePriceUsd: 1,
      symbol: 'TKN',
    })
    expect(a.verdict).toBe('fair')
    expect(a.executionCostPct).toBeCloseTo(0.5, 5)
    expect(a.executionCostUsd).toBeCloseTo(0.5, 5)
    expect(a.expectedUsdcOut).toBeCloseTo(99.5, 6)
    expect(a.minUsdcOut).toBeCloseTo(98.5, 6)
    expect(a.priceImpactPct).toBeCloseTo(0.1, 6)
  })

  it('flags 2-5% cost as caution and >5% as costly with the dollar cost', () => {
    const caution = assessExitQuote({ quote: quote('100000000', '97000000'), inputDecimals: 6, referencePriceUsd: 1, symbol: 'TKN' })
    expect(caution.verdict).toBe('caution')
    const costly = assessExitQuote({ quote: quote('100000000', '80000000'), inputDecimals: 6, referencePriceUsd: 1, symbol: 'TKN' })
    expect(costly.verdict).toBe('costly')
    expect(costly.plainLanguage).toContain('$20.00')
  })

  it('warns that waiting is risky when the token is crashing', () => {
    const a = assessExitQuote({
      quote: quote('100000000', '90000000'),
      inputDecimals: 6,
      referencePriceUsd: 1,
      change24hPct: -45,
      symbol: 'TKN',
    })
    expect(a.falling).toBe(true)
    expect(a.plainLanguage).toContain('down 45% in 24h')
  })

  it('never claims fairness without a CoinGecko reference price', () => {
    const a = assessExitQuote({ quote: quote('100000000', '99000000'), inputDecimals: 6, referencePriceUsd: null, symbol: 'TKN' })
    expect(a.verdict).toBe('no-reference')
    expect(a.executionCostPct).toBeNull()
  })

  it('converts UI amounts to base units exactly and rejects overflow inputs safely', () => {
    expect(toBaseUnits(1.5, 6)).toBe(1_500_000n)
    expect(toBaseUnits(0.000001, 6)).toBe(1n)
    expect(toBaseUnits(12345678.9, 5)).toBe(1234567890000n)
    expect(toBaseUnits(0, 9)).toBe(0n)
    expect(toBaseUnits(-1, 9)).toBe(0n)
    expect(toBaseUnits(1e21, 6)).toBe(0n)
    expect(toBaseUnits(Number.POSITIVE_INFINITY, 6)).toBe(0n)
    expect(toBaseUnits(1, -1)).toBe(0n)
    expect(toBaseUnits(1, 19)).toBe(0n)
  })
})

import { computeShieldScore } from '../src/shield.js'

describe('Shield compound risk', () => {
  it('never grades a token above C when mint authority is live and top 10 hold >50%', () => {
    const out = computeShieldScore({
      mintAuthority: 'yes',
      freezeAuthority: 'no',
      isHoneypot: 'no',
      top10Pct: 61.45,
      liquidityUsd: 2_000_000,
      gtScore: 80,
    })
    expect(['C', 'D', 'F']).toContain(out.grade)
    expect(out.signals.some((s) => s.key === 'supply_control' && s.status === 'danger')).toBe(true)
    expect(out.riskSummary).toContain('insider supply control')
  })
})
