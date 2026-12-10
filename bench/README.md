# PocketPulse live proxy benchmark

This benchmark measures end-to-end HTTP response latency and live response validity across the six public PocketPulse proxy routes (`health`, `assetlinks`, `exit/quote` for $25 of SKR against CoinGecko market price + Jupiter route, `token/shield` for SKR, `alerts/evaluate`, and `.skr` domain resolution), rather than comparing against fabricated third-party latency figures.

Run `make bench` (or `BENCH_N=5 PROXY_URL=https://pocketpulse-api.vercel.app node bench/bench.mjs`) with Node 22+ and internet access; results are written to `bench/results.json` with `n`, `meanMs`, `p50Ms`, `p95Ms`, and `failures`.

Limits: numbers include runner-to-Vercel network RTT and reflect the active proxy mode recorded in `results.json` (currently `coingecko-analyst` on the live Vercel deployment, or `coingecko-public-fallback` when `COINGECKO_API_KEY` is unset); they do not measure Android UI frame times, MWA wallet round-trip time, or Solana mainnet swap confirmation.
