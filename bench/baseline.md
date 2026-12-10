# Baseline comparison

## What PocketPulse replaces

On mobile today, reacting to a Solana token price alert requires stitching together separate apps and manual checks:

1. Receive a price alert in a tracking app (for example, CoinGecko mobile app price alerts: https://www.coingecko.com/en/mobile).
2. Copy the token mint address and open a separate wallet or DEX aggregator swap UI (for example, Jupiter Swap: https://jup.ag/).
3. Switch back to CoinGecko to check whether the quoted swap output has hidden price impact or route spread against the market price.
4. Return to the wallet app to sign the swap.

## Structural difference in PocketPulse

PocketPulse collapses the check into one Android flow triggered directly from the notification:

| Dimension | Manual multi-app flow | PocketPulse (v1.1.1) |
|---|---|---|
| Entry from alert | Open tracker, copy mint, open swap app | Tap **Exit to USDC** on the Android notification; Action screen opens with the exit already quoted |
| Execution cost vs CoinGecko | User calculates manually across apps | Computed server-side (`GET /api/v1/exit/quote`) against CoinGecko `/simple/token_price` and graded `fair` (<=2%), `caution` (2-5%), or `costly` (>5% red button with USD cost) |
| Pre-sign safety check | Wallet displays raw tx bytes | Mainnet `simulateTransaction` + wallet balance check + 30 s blockhash expiry auto-rebuild before MWA opens |
| API key exposure | Direct client calls risk leaking keys | Zero CoinGecko keys in APK; stateless HTTPS proxy (`backend/`) |

## What is measured vs structural

- **Measured (`make bench`, saved in `bench/results.json`)**: live HTTP latency (`mean`, `p50`, `p95`) and failure count of the PocketPulse proxy endpoints (`exit/quote`, `shield`, `alerts/evaluate`, `skr/resolve`, `health`, `assetlinks.json`).
- **Structural (not timed against third-party apps)**: tap and app-switch counts above are workflow comparisons, not synthetic stopwatch numbers.
