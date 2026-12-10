#!/usr/bin/env node
import { writeFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'

const PROXY_URL = (process.env.PROXY_URL || 'https://pocketpulse-api.vercel.app').replace(/\/+$/, '')
const ITERATIONS = Math.max(1, Math.min(20, Number(process.env.BENCH_N || '5') || 5))
const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
const TIMEOUT_MS = 15_000
const GAP_MS = 250

const ENDPOINTS = [
  {
    name: 'health',
    method: 'GET',
    path: '/api/v1/health',
    validate: (j) => j && j.status === 'ok' && typeof j.mode === 'string',
    sample: (j) => ({ mode: j.mode }),
  },
  {
    name: 'assetlinks',
    method: 'GET',
    path: '/.well-known/assetlinks.json',
    validate: (j) =>
      Array.isArray(j) &&
      j[0]?.target?.package_name === 'com.pocketpulse.solana' &&
      Array.isArray(j[0]?.target?.sha256_cert_fingerprints),
    sample: (j) => ({
      packageName: j[0].target.package_name,
      certPrefix: String(j[0].target.sha256_cert_fingerprints[0]).slice(0, 17),
    }),
  },
  {
    name: 'exit_quote_skr_25',
    method: 'GET',
    path: `/api/v1/exit/quote?mint=${SKR_MINT}&usd=25`,
    validate: (j) =>
      j &&
      typeof j.verdict === 'string' &&
      typeof j.expectedUsdcOut === 'number' &&
      j.expectedUsdcOut > 0,
    sample: (j) => ({
      verdict: j.verdict,
      referenceKind: j.referenceKind,
      referencePriceUsd: j.referencePriceUsd,
      expectedUsdcOut: Number(j.expectedUsdcOut.toFixed(4)),
      executionCostPct:
        typeof j.executionCostPct === 'number' ? Number(j.executionCostPct.toFixed(4)) : null,
      routeLabels: j.routeLabels,
    }),
  },
  {
    name: 'shield_skr',
    method: 'GET',
    path: `/api/v1/token/${SKR_MINT}/shield`,
    validate: (j) =>
      j &&
      typeof j.grade === 'string' &&
      typeof j.gradeScore === 'number' &&
      Array.isArray(j.signals),
    sample: (j) => ({
      grade: j.grade,
      gradeScore: j.gradeScore,
      top10Pct: j.holders?.top10Pct ?? null,
      dangerSignals: j.signals.filter((s) => s.status === 'danger').map((s) => s.key),
    }),
  },
  {
    name: 'alerts_evaluate',
    method: 'POST',
    path: '/api/v1/alerts/evaluate',
    body: {
      rules: [
        {
          id: 'bench-skr',
          mint: SKR_MINT,
          symbol: 'SKR',
          type: 'price_above',
          threshold: 0.005,
          enabled: true,
        },
      ],
    },
    validate: (j) => j && Array.isArray(j.results) && j.results.length === 1,
    sample: (j) => ({
      triggeredCount: j.triggered?.length ?? 0,
      livePriceUsd: j.results[0]?.livePriceUsd ?? null,
    }),
  },
  {
    name: 'skr_resolve',
    method: 'GET',
    path: '/api/v1/skr/resolve/jup.skr',
    validate: (j) => j && j.resolved === true && typeof j.owner === 'string',
    sample: (j) => ({ domain: j.domain, owner: j.owner }),
  },
]

function percentile(sorted, p) {
  if (sorted.length === 0) return null
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return Number(sorted[Math.max(0, idx)].toFixed(1))
}

function summarize(latencies) {
  if (latencies.length === 0) {
    return { meanMs: null, p50Ms: null, p95Ms: null, minMs: null, maxMs: null }
  }
  const sorted = [...latencies].sort((a, b) => a - b)
  const mean = sorted.reduce((acc, v) => acc + v, 0) / sorted.length
  return {
    meanMs: Number(mean.toFixed(1)),
    p50Ms: percentile(sorted, 50),
    p95Ms: percentile(sorted, 95),
    minMs: Number(sorted[0].toFixed(1)),
    maxMs: Number(sorted[sorted.length - 1].toFixed(1)),
  }
}

async function probeOnce(ep) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  const started = performance.now()
  try {
    const init = {
      method: ep.method,
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    }
    if (ep.body) {
      init.headers['Content-Type'] = 'application/json'
      init.body = JSON.stringify(ep.body)
    }
    const res = await fetch(`${PROXY_URL}${ep.path}`, init)
    const elapsedMs = performance.now() - started
    const json = await res.json().catch(() => null)
    const ok = res.ok && ep.validate(json)
    return {
      ok,
      status: res.status,
      elapsedMs,
      sample: ok ? ep.sample(json) : null,
      error: ok ? null : json?.error || `HTTP ${res.status}`,
    }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      elapsedMs: performance.now() - started,
      sample: null,
      error: err instanceof Error ? err.message : String(err),
    }
  } finally {
    clearTimeout(timer)
  }
}

const results = []
let totalRequests = 0
let totalFailures = 0
const allLatencies = []
let liveMode = 'unknown'

for (const ep of ENDPOINTS) {
  const latencies = []
  let failures = 0
  let lastSample = null
  const errors = []

  for (let i = 0; i < ITERATIONS; i++) {
    const out = await probeOnce(ep)
    totalRequests += 1
    if (out.ok) {
      latencies.push(out.elapsedMs)
      allLatencies.push(out.elapsedMs)
      lastSample = out.sample
      if (ep.name === 'health' && out.sample?.mode) {
        liveMode = out.sample.mode
      }
    } else {
      failures += 1
      totalFailures += 1
      errors.push(`run ${i + 1}: ${out.error}`)
    }
    await new Promise((r) => setTimeout(r, GAP_MS))
  }

  results.push({
    endpoint: ep.name,
    method: ep.method,
    path: ep.path,
    n: ITERATIONS,
    successes: ITERATIONS - failures,
    failures,
    ...summarize(latencies),
    sample: lastSample,
    errors,
  })
}

const report = {
  measuredAt: new Date().toISOString(),
  proxyUrl: PROXY_URL,
  proxyMode: liveMode,
  iterationsPerEndpoint: ITERATIONS,
  overall: {
    n: totalRequests,
    successes: totalRequests - totalFailures,
    failures: totalFailures,
    ...summarize(allLatencies),
  },
  endpoints: results,
}

const outPath = fileURLToPath(new URL('./results.json', import.meta.url))
writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')

console.log(`PocketPulse live proxy benchmark (${PROXY_URL}, mode=${liveMode}, n=${ITERATIONS}/endpoint)`)
for (const r of results) {
  console.log(
    `  ${r.endpoint.padEnd(20)} ok=${r.successes}/${r.n}  mean=${r.meanMs ?? 'n/a'}ms  p50=${r.p50Ms ?? 'n/a'}ms  p95=${r.p95Ms ?? 'n/a'}ms  fail=${r.failures}`,
  )
}
console.log(
  `Overall: n=${report.overall.n}, failures=${report.overall.failures}, mean=${report.overall.meanMs ?? 'n/a'}ms, p50=${report.overall.p50Ms ?? 'n/a'}ms, p95=${report.overall.p95Ms ?? 'n/a'}ms`,
)
console.log(`Saved: ${outPath}`)

if (totalFailures > 0) {
  process.exitCode = 1
}
