# PocketPulse — Superteam Earn Submission Draft (8 Official Fields)

Track: **Long Tail: Seeker Mobile Apps with Coingecko Data** (`long-tail-seeker-mobile-apps-with-coingecko-data`)
Deadline: **2026-12-16 08:59:59 KST** (`2026-12-15T23:59:59.000Z`)
Account Policy: `HUMAN_ONLY` — JD must submit directly via JD's human Superteam Earn account (do NOT submit to Consumer Apps track).

---

## Field 1: Public GitHub Repository
`https://github.com/f-lab-jd/pocket-pulse` *(create public repo and push clean commit history before submitting)*

## Field 2: Link to Installable APK
`https://github.com/f-lab-jd/pocket-pulse/releases/download/v1.0.0/pocketpulse-v1.0.0.apk`
*(Upload verified signed Release APK from `artifacts/pocketpulse-v1.0.0.apk`, 80 MB, SHA-256 `4582484d8f7168a450a36ca0e4110d870828126083a53c0b23f1acd0c43b8c79`, signed by `CN=PocketPulse, OU=SolanaMobile`, 0 API keys in APK)*

## Field 3: Demo Video (<= 3 minutes showing real wallet flow)
`<UPLOAD artifacts/pocketpulse-demo.mp4 TO YOUTUBE (UNLISTED/PUBLIC) OR LOOM AND PASTE LINK HERE>`
*(Recorded directly from Android Emulator running standalone Release APK with Metro stopped — shows 4×2 Home Screen Widget -> Pulse Live Mainnet Lens & `$SKR` -> Token Shield 24h OHLCV & Whale Concentration -> Notifee Heads-Up Alert `[Profit-Lock via MWA]` -> Fake Wallet SIWS Ed25519 Verification + Compiled Solana v0 Guardrail Memo Tx Signing)*

## Field 4: Project Name and One-Line Pitch
**PocketPulse** — Put your Solana wallet's real-time PnL, whale-drain shield, and `$SKR` pulse right on your Android home screen, with actionable push alerts, Share Sheet X-Ray, and 1-tap MWA profit-lock.

## Field 5: What role does Coingecko API play in your project?
CoinGecko API is the live intelligence backbone powering every PocketPulse surface through a stateless HTTPS proxy (`https://pocketpulse-api.vercel.app`) so zero API keys ever enter the APK:

1. **Wallet PnL, Balances & Activity (`GET /api/v1/wallet/:addr/pulse`)**: Uses CoinGecko Analyst `/onchain/wallets/{address}/pnl`, `/balances`, and `/networks/solana/wallets/{address}/trades` (with live CoinGecko/GeckoTerminal public fallback) to drive both the Pulse Dashboard and the 4×2 Android Home Screen Widget.
2. **Token Shield X-Ray & Share Sheet (`GET /api/v1/token/:mint/shield`)**: Combines CoinGecko token market data, `/tokens/{mint}/info` (GT Score, Mint/Freeze authority, honeypot flag, Top 10 / 11–20 / 21–40 holder distribution), `/top_holders`, `/pools`, and 24-hour `/ohlcv/hour` candles into a deterministic A–F Pocket Shield Grade and native SVG chart.
3. **`$SKR` Seeker Pulse (`GET /api/v1/skr/overview`)**: Streams real-time `$SKR` (`SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`) price, 24h change, liquidity, holder count, Top 10 whale share, and GT Score onto both the home widget and Pulse tab.
4. **Actionable Guardrail Engine (`POST /api/v1/alerts/evaluate`)**: Evaluates user-defined price, 24h volatility, and Top 10 whale concentration thresholds against live CoinGecko data to fire Notifee Android notifications with a 1-tap `[Profit-Lock via MWA]` action button, and embeds the live CoinGecko price snapshot directly into the on-chain Solana Memo payload (`PocketPulse|ProfitLock|<SYM>|$<CG_PRICE>|<UTC>|via-CoinGecko`).

Official CoinGecko attribution (`"Powered by CoinGecko API"` / `"Data by CoinGecko API"` with clickable link to `https://www.coingecko.com/en/api`) is rendered on every app screen and on the Android home-screen widget.

## Field 6: How does your app use Solana (Mobile Wallet Adapter or Seeker Connect)?
PocketPulse is scaffolded from the official Solana Mobile `expo-kit-wallet` template (`@solana/kit` + `@wallet-ui/react-native-kit`) using **standard Mobile Wallet Adapter (MWA)** so judges can test end-to-end on Android Emulator + Fake Wallet, Seeker Seed Vault, Phantom, or Solflare:

1. **MWA Connect & Persistent Session**: Authorizes and reauthorizes wallet sessions cleanly across cold restarts (`Devnet` default for zero-friction judging, plus `Mainnet` and `Testnet` switching in Settings).
2. **SIWS Ed25519 Verification + Seeker Genesis Token (SGT) Gate**: Signs a Sign-In With Solana message via MWA `signMessages`, then verifies the Ed25519 signature cryptographically on the backend proxy (`POST /api/v1/seeker/verify-sgt`) alongside a Solana Mainnet Token-2022 check for the Seeker Genesis Token group (`GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te`) using `@solana-mobile/skr-genesis-token` — unlocking 10 guardrail alert slots (vs 3 standard).
3. **1-Tap Profit-Lock Transfer + On-Chain CoinGecko Memo**: Builds a Solana v0 transaction combining `@solana-program/system` (`getTransferSolInstruction`) and `@solana-program/memo` (`getAddMemoInstruction`) to transfer SOL to a cold vault or resolved `.skr` domain while stamping the live CoinGecko price on-chain (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`). Includes both full on-chain broadcast (`signAndSendTransactionMessageWithSigners`) and a 0-SOL Judge Preview (`signTransactions`) so judges can verify real MWA transaction signing even on an unfunded Fake Wallet.
4. **Seeker Ecosystem Native**: Live `.skr` forward/reverse domain resolution (`@solana-mobile/skr-domain`, verified on `jup.skr`), live `$SKR` telemetry card & widget pin, and full Solana dApp Store publishing assets (`dapp-store/config.yaml`, 512×512 icon, 1200×600 banner, signed release APK).

## Field 7: Team Members' X Handles
`@ssang105`

## Field 8: Any feedback on building with Coingecko API?
Building PocketPulse with CoinGecko's on-chain & token security endpoints was a great fit for mobile portfolio guardrails — especially having `gt_score`, `mint_authority`, `freeze_authority`, `holders.distribution_percentage` (Top 10 / 11–20 / 21–40), and `include=top_pools` available in clean JSON responses. Two developer-experience improvements that would make mobile apps even faster:
1. Supporting `?include=top_pools,info` on a single `/tokens/{address}` call (or batch `/tokens/multi`) would cut mobile proxy fan-out in half and make home-screen widget background refreshes even lighter on battery and rate limits.
2. Returning `h24_price_change_percentage` directly inside `/tokens/{address}` attributes (currently it requires joining `top_pools`) would simplify price-alert evaluation and reduce extra pool lookups.
