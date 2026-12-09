import type { ShieldGrade, ShieldSignal } from './types.js'

export interface ShieldScoreInput {
  mintAuthority: 'yes' | 'no' | 'unknown'
  freezeAuthority: 'yes' | 'no' | 'unknown'
  isHoneypot: 'yes' | 'no' | 'unknown'
  top10Pct: number | null
  liquidityUsd: number | null
  gtScore: number | null
}

export interface ShieldScoreOutput {
  grade: ShieldGrade
  gradeScore: number
  riskSummary: string
  signals: ShieldSignal[]
}

export function computeShieldScore(input: ShieldScoreInput): ShieldScoreOutput {
  let score = 100
  const signals: ShieldSignal[] = []

  if (input.isHoneypot === 'yes') {
    score -= 60
    signals.push({
      key: 'honeypot',
      label: 'Honeypot Check',
      status: 'danger',
      detail: 'Flagged as potential honeypot by CoinGecko security scan.',
    })
  } else if (input.isHoneypot === 'no') {
    signals.push({
      key: 'honeypot',
      label: 'Honeypot Check',
      status: 'safe',
      detail: 'No honeypot behavior detected.',
    })
  } else {
    signals.push({
      key: 'honeypot',
      label: 'Honeypot Check',
      status: 'unknown',
      detail: 'Honeypot telemetry unavailable for this mint.',
    })
  }

  if (input.mintAuthority === 'yes') {
    score -= 18
    signals.push({
      key: 'mint_authority',
      label: 'Mint Authority',
      status: 'warn',
      detail: 'Active mint authority — supply can still be minted.',
    })
  } else if (input.mintAuthority === 'no') {
    signals.push({
      key: 'mint_authority',
      label: 'Mint Authority',
      status: 'safe',
      detail: 'Mint authority revoked — fixed supply.',
    })
  } else {
    score -= 5
    signals.push({
      key: 'mint_authority',
      label: 'Mint Authority',
      status: 'unknown',
      detail: 'Mint authority status unknown.',
    })
  }

  if (input.freezeAuthority === 'yes') {
    score -= 22
    signals.push({
      key: 'freeze_authority',
      label: 'Freeze Authority',
      status: 'danger',
      detail: 'Active freeze authority — holder accounts can be frozen.',
    })
  } else if (input.freezeAuthority === 'no') {
    signals.push({
      key: 'freeze_authority',
      label: 'Freeze Authority',
      status: 'safe',
      detail: 'Freeze authority revoked — accounts cannot be frozen.',
    })
  } else {
    score -= 5
    signals.push({
      key: 'freeze_authority',
      label: 'Freeze Authority',
      status: 'unknown',
      detail: 'Freeze authority status unknown.',
    })
  }

  if (input.top10Pct !== null) {
    if (input.top10Pct >= 75) {
      score -= 25
      signals.push({
        key: 'whale_concentration',
        label: 'Top 10 Concentration',
        status: 'danger',
        detail: `Top 10 holders control ${input.top10Pct.toFixed(1)}% — high whale drain risk.`,
      })
    } else if (input.top10Pct >= 45) {
      score -= 12
      signals.push({
        key: 'whale_concentration',
        label: 'Top 10 Concentration',
        status: 'warn',
        detail: `Top 10 holders control ${input.top10Pct.toFixed(1)}% — watch whale movements.`,
      })
    } else {
      signals.push({
        key: 'whale_concentration',
        label: 'Top 10 Concentration',
        status: 'safe',
        detail: `Top 10 holders control ${input.top10Pct.toFixed(1)}% — well distributed.`,
      })
    }
  } else {
    signals.push({
      key: 'whale_concentration',
      label: 'Top 10 Concentration',
      status: 'unknown',
      detail: 'Holder concentration data not yet indexed.',
    })
  }

  if (input.liquidityUsd !== null) {
    if (input.liquidityUsd < 25_000) {
      score -= 25
      signals.push({
        key: 'liquidity',
        label: 'Pool Liquidity',
        status: 'danger',
        detail: `Thin liquidity ($${Math.round(input.liquidityUsd).toLocaleString()}) — high slippage risk.`,
      })
    } else if (input.liquidityUsd < 250_000) {
      score -= 10
      signals.push({
        key: 'liquidity',
        label: 'Pool Liquidity',
        status: 'warn',
        detail: `Moderate liquidity ($${Math.round(input.liquidityUsd).toLocaleString()}).`,
      })
    } else {
      signals.push({
        key: 'liquidity',
        label: 'Pool Liquidity',
        status: 'safe',
        detail: `Deep liquidity ($${Math.round(input.liquidityUsd).toLocaleString()}).`,
      })
    }
  }

  if (input.gtScore !== null) {
    if (input.gtScore < 45) {
      score -= 15
      signals.push({
        key: 'gt_score',
        label: 'CoinGecko GT Score',
        status: 'danger',
        detail: `GT Score ${input.gtScore.toFixed(1)}/100 — elevated risk.`,
      })
    } else if (input.gtScore < 70) {
      score -= 5
      signals.push({
        key: 'gt_score',
        label: 'CoinGecko GT Score',
        status: 'warn',
        detail: `GT Score ${input.gtScore.toFixed(1)}/100 — moderate trust.`,
      })
    } else {
      signals.push({
        key: 'gt_score',
        label: 'CoinGecko GT Score',
        status: 'safe',
        detail: `GT Score ${input.gtScore.toFixed(1)}/100 — strong on-chain trust.`,
      })
    }
  }

  // Compound risk: a live mint authority on a supply the top 10 already dominate
  // means insiders can both print and dump. Treat it as a danger, not two warnings.
  if (input.mintAuthority === 'yes' && input.top10Pct !== null && input.top10Pct >= 50) {
    score -= 12
    signals.push({
      key: 'supply_control',
      label: 'Insider Supply Control',
      status: 'danger',
      detail: `Mint authority is live and the top 10 hold ${input.top10Pct.toFixed(1)}% — insiders can mint and dump.`,
    })
  }

  let clamped = Math.max(0, Math.min(100, Math.round(score)))
  // Any danger signal caps the grade at C: a token cannot look "healthy" with a red flag.
  if (signals.some((sig) => sig.status === 'danger')) {
    clamped = Math.min(clamped, 69)
  }
  let grade: ShieldGrade = 'F'
  let riskSummary = 'Critical risk signals detected — inspect before trading.'
  if (clamped >= 85) {
    grade = 'A'
    riskSummary = 'Strong liquidity and clean token security signals.'
  } else if (clamped >= 70) {
    grade = 'B'
    riskSummary = 'Healthy profile with minor concentration or authority caveats.'
  } else if (clamped >= 55) {
    grade = 'C'
    riskSummary = 'Mixed risk profile — monitor whale concentration and guardrails.'
  } else if (clamped >= 40) {
    grade = 'D'
    riskSummary = 'Elevated risk — keep size small and set an exit alert.'
  }

  const dangers = signals.filter((sig) => sig.status === 'danger').map((sig) => sig.label.toLowerCase())
  if (dangers.length > 0) {
    riskSummary = `${riskSummary} Red flags: ${dangers.join(', ')}.`
  }

  return {
    grade,
    gradeScore: clamped,
    riskSummary,
    signals,
  }
}
