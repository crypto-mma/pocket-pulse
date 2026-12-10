# PocketPulse

> Native Android and Solana Seeker portfolio guardrail app. Your Solana holdings stay on your home screen, and when a CoinGecko alert fires, tapping **Exit to USDC** opens a Jupiter route graded against CoinGecko's aggregated market price before your wallet signs over Mobile Wallet Adapter.

Built with the official Solana Mobile `expo-kit-wallet` template (`@solana/kit` and `@wallet-ui/react-native-kit`), powered by **CoinGecko API** through a stateless HTTPS proxy so zero API keys ship inside the Android APK.

[![Powered by CoinGecko API](https://img.shields.io/badge/Data-Powered%20by%20CoinGecko%20API-8DC63F?style=flat-square)](https://www.coingecko.com/en/api)
[![Solana Mobile MWA](https://img.shields.io/badge/Solana%20Mobile-MWA%20%2B%20Seeker%20Ready-14F195?style=flat-square)](https://docs.solanamobile.com)
[![Zero API Keys in APK](https://img.shields.io/badge/Security-0%20API%20Keys%20in%20APK-0EA5E9?style=flat-square)](#security-zero-api-keys-in-apk)

## First 60 seconds (no login, no wallet needed)

- **Installable release APK (`v1.1.1`)**: [`pocketpulse-v1.1.1.apk`](https://github.com/crypto-mma/pocket-pulse/releases/download/v1.1.1/pocketpulse-v1.1.1.apk) (standalone signed release APK, package `com.pocketpulse.solana`, SHA-256 `9c68ee8e8f6fd40cdd78169cecc1eefa970e47f7e3ee663811309aca91eacfce`, 0 CoinGecko keys in bundle).
- **Demo video (2:47, 1080p, emulator + Fake Wallet, devnet)**: [Watch on YouTube](https://youtu.be/HIW47oECmfw) (`https://youtu.be/HIW47oECmfw`). The video has ElevenLabs `jd-ko` English narration, calm background music, and burned-in English captions. Nothing is broadcast on mainnet. Script, timings, and exact scope are in [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md).
- **Live proxy preview (Vercel deployed in `coingecko-analyst` mode, click directly in a browser, no login or wallet required)**:
  - Proxy health (`mode: coingecko-analyst`, HTTP 200): [`GET /api/v1/health`](https://pocketpulse-api.vercel.app/api/v1/health)
  - Live `$25 SKR` Exit to USDC quote graded against CoinGecko market price: [`GET /api/v1/exit/quote?mint=SKRbvo...&usd=25`](https://pocketpulse-api.vercel.app/api/v1/exit/quote?mint=SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3&usd=25)
  - Live `SKR` Token Shield X-Ray (`coingecko-analyst`, HTTP 200, grade D, 53/100, insider supply control red flag, 24h OHLCV): [`GET /api/v1/token/SKRbvo.../shield`](https://pocketpulse-api.vercel.app/api/v1/token/SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3/shield)
  - Live mainnet wallet portfolio read-only: [`GET /api/v1/wallet/86xCn...MMY/pulse`](https://pocketpulse-api.vercel.app/api/v1/wallet/86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY/pulse)
  - Live `.skr` domain resolution (`jup.skr`): [`GET /api/v1/skr/resolve/jup.skr`](https://pocketpulse-api.vercel.app/api/v1/skr/resolve/jup.skr)
  - Verifiable MWA Digital Asset Links: [`GET /.well-known/assetlinks.json`](https://pocketpulse-api.vercel.app/.well-known/assetlinks.json)
- **One-minute local verification**:

```bash
cd backend && npm install && npm test && npm run typecheck
cd .. && make bench
```

## Official judging criteria: 1:1 evidence map

Track: **CoinGecko x Superteam Long Tail: Seeker Mobile Apps with Coingecko Data** (submitted to this track only, not Consumer Apps).

| Official criterion (verbatim from listing) | Concrete evidence in this repository and live deployment |
|---|---|
| **Usefulness**: "a real problem for a specific user. Would someone use it next week?" | Mobile Solana holders get price alerts that stop at telling them a move happened. PocketPulse opens a pre-priced **Exit to USDC** quote from the Android notification, compares Jupiter's output against CoinGecko's aggregated market price, and exposes hidden route cost before signing ([`exit.ts`](backend/src/exit.ts#L89-L156), [`exit-to-usdc-card.tsx`](app/src/features/pocketpulse/ui/exit-to-usdc-card.tsx)). |
| **Coingecko data at work**: "the data drives the product, and it's used well." | Live Vercel proxy runs in `coingecko-analyst` mode (HTTP 200 verified on `/api/v1/health` and `/api/v1/token/{mint}/shield`, server-side key only). CoinGecko prices and security signals gate every decision: `/simple/token_price/solana` sets the `fair` / `caution` / `costly` exit verdict ([`coingecko.ts`](backend/src/coingecko.ts#L260-L315)), onchain `/tokens/{mint}` + `/info` + `/pools/{pool}/ohlcv/hour` drive Token Shield grades and alert triggers ([`coingecko.ts`](backend/src/coingecko.ts#L400-L602), [`coingecko.ts`](backend/src/coingecko.ts#L923-L1009)), and `/wallets/{addr}/pnl` + `/balances` + `/tokens/multi` drive Pulse and the 4x2 widget ([`coingecko.ts`](backend/src/coingecko.ts#L605-L817)). |
| **Execution**: "it works end to end. Judges install the APK and run the connect and sign flow themselves." | Signed standalone release APK [`pocketpulse-v1.1.1.apk`](https://github.com/crypto-mma/pocket-pulse/releases/tag/v1.1.1) verified end to end on Android Emulator (API 34) + official Fake Wallet. Digital Asset Links at [`/.well-known/assetlinks.json`](https://pocketpulse-api.vercel.app/.well-known/assetlinks.json) verify `com.pocketpulse.solana`. 15/15 backend tests pass (`npm test`), and `make bench` passes 30/30 live proxy checks in `coingecko-analyst` mode (`bench/results.json`). |
| **Solana integration**: "meaningful use of Solana through Mobile Wallet Adapter or Seeker Connect: wallets, payments, programs or onchain data." | Standard MWA via `@wallet-ui/react-native-kit` and `@solana/kit`: `signTransactions` signs live Jupiter v0 swap transactions ([`exit-actions.ts`](app/src/features/pocketpulse/exit-actions.ts#L18-L52)), `signMessages` runs server-verified Ed25519 SIWS ([`solana.ts`](backend/src/solana.ts#L69-L112)), `signAndSendTransactionMessageWithSigners` sends SOL + Memo transactions ([`solana-actions.ts`](app/src/features/pocketpulse/solana-actions.ts#L63-L146)), and mainnet `simulateTransaction` checks swap settleability before signing ([`exit.ts`](backend/src/exit.ts#L273-L293)). |
| **Design and demo**: "clear mobile UX and a clear 3-minute story." | [2:47 emulator demo video](https://youtu.be/HIW47oECmfw) (`1920x1080`, ElevenLabs `jd-ko` English narration, calm background music, English captions, honest devnet/no-broadcast frame badge) walking through alert, Exit to USDC fair check, wallet sign, wallet decline, and Token Shield D grade ([`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)), paired with matching v1.1.1 screenshots below. |
| **Track lens**: "does it only make sense on a phone, and does the wallet flow work when a judge installs the APK?" | Three Android OS surfaces unavailable to web apps: 4x2 Home Screen Widget ([`PocketPulseWidget.tsx`](app/src/features/pocketpulse/widget/PocketPulseWidget.tsx)), actionable heads-up Notifee notifications with `[Exit to USDC]` and `[Inspect Shield]` buttons plus periodic on-device background task ([`notifications.ts`](app/src/features/pocketpulse/notifications.ts#L39-L146)), and Android Share Sheet `ACTION_SEND` intent filter ([`withShareIntent.js`](app/plugins/withShareIntent.js)). |
| **Seeker bonus**: "SKR, the Seeker Genesis Token, and a project that is ready to submit to the dApp Store." | Live `$SKR` card and widget line ([`coingecko.ts`](backend/src/coingecko.ts#L319-L398)), mainnet Token-2022 Seeker Genesis Token check unlocking 3 to 10 alert slots ([`solana.ts`](backend/src/solana.ts#L163-L185), [`app.ts`](backend/src/app.ts#L385-L454)), `.skr` domain forward and reverse resolution ([`solana.ts`](backend/src/solana.ts#L118-L161)), and release-signed APK plus [`dapp-store/config.yaml`](dapp-store/config.yaml) with 512x512 icon, 1200x600 banner, and v1.1.1 screenshots. |
| **Disqualification guards**: native APK, zero leaked keys, no fake claims, single track. | Native Android Expo/React Native APK (not web/PWA), 0 CoinGecko keys in APK bundle and git history ([`#security-zero-api-keys-in-apk`](#security-zero-api-keys-in-apk)), keyless [`.env.example`](.env.example), explicit [Honest limits](#honest-limits), submitted only to Long Tail Seeker Mobile Apps. |

## Architecture

```text
+-------------------------------------------------------------------+
| Android / Solana Seeker Native APK (com.pocketpulse.solana)       |
|  - 4x2 Home Widget (react-native-android-widget)                  |
|  - On-Device Guardrails + Heads-Up Alerts (@notifee + BG task)    |
|  - Android Share Sheet (ACTION_SEND -> Token Shield X-Ray)        |
|  - **Mobile Wallet Adapter** (@solana/kit + wallet-ui):           |
|      signTransactions (Jupiter v0 swap), signMessages (SIWS),     |
|      signAndSendTransactionMessageWithSigners (SOL + Memo)        |
|  - ZERO CoinGecko API keys in APK                                 |
+---------------------------------+---------------------------------+
                                  | HTTPS JSON
                                  v
+-------------------------------------------------------------------+
| Stateless HTTPS Proxy (/backend -> pocketpulse-api.vercel.app)    |
|  - Sliding-window rate limit (120 req/min/IP) + in-memory TTL     |
|  - /.well-known/assetlinks.json (MWA dApp identity verification)  |
|  - Runs live in coingecko-analyst mode (server-side key only)     |
+------------------+--------------------------+---------------------+
                   |                          |
                   v                          v
+----------------------------------+  +-----------------------------+
| **CoinGecko API**                |  | Solana Mainnet RPC + Jupiter|
|  - /simple/token_price (10s)     |  |  - Jupiter lite-api quote   |
|  - /onchain tokens, info, OHLCV  |  |    and unsigned v0 swap tx  |
|  - /onchain wallets pnl/balances |  |  - simulateTransaction      |
|  - Public GeckoTerminal fallback |  |  - SGT Token-2022 + .skr    |
+----------------------------------+  +-----------------------------+
```

## Screenshots (v1.1.1 release APK on Android Emulator + Fake Wallet)

| Home Screen Widget (4x2) | Pulse Dashboard + MWA | Token Shield (SKR Grade D) | Alert with [Exit to USDC] | Exit Signed + Decline + SIWS |
| :---: | :---: | :---: | :---: | :---: |
| ![Widget](docs/screenshots/widget-homescreen.png) | ![Pulse](docs/screenshots/screenshot-1-pulse.png) | ![Shield](docs/screenshots/screenshot-2-shield.png) | ![Alerts](docs/screenshots/screenshot-3-alerts.png) | ![Action](docs/screenshots/screenshot-4-action.png) |

## The core flow: alert, fair exit check, MWA sign

1. An on-device background check (every 15 minutes or more; edge-triggered once per crossing, re-armed when the condition clears) or manual **Evaluate Now** evaluates live CoinGecko price, 24h move, and top-10 holder concentration rules and posts a heads-up Android notification.
2. Tapping **[Exit to USDC]** on the notification opens the Action screen with the exit cost already fetched. PocketPulse fetches a Jupiter route to USDC sized from your mainnet holding (25%, 50%, or All) or in USD (`$10`, `$25`, `$100`) if you hold none.
3. Before signing, PocketPulse compares the USDC output against **CoinGecko's aggregated market price** (`/simple/token_price/solana`, 10 s cache) and shows the execution cost in dollars and percent:
   - `fair` (`<= 2%` cost), `caution` (`2% to 5%`), or `costly` (`> 5%`: the sign button turns red and states the dollar cost).
   - A 24h drop of `30%` or more adds a warning that waiting carries risk too.
   - If CoinGecko has no price, the verdict is `no-reference` and never claims the exit is fair.
   - The unsigned swap is simulated on mainnet (`simulateTransaction`) and checked against wallet balance before MWA opens.
4. Your wallet signs the Jupiter v0 swap over **Mobile Wallet Adapter**. Quotes older than 30 seconds are rebuilt automatically before signing to avoid expired blockhashes. On devnet (default for emulator testing with Fake Wallet), the wallet signs the real swap transaction and nothing is broadcast. On mainnet (Settings -> Mainnet), PocketPulse broadcasts the signed swap, polls `getSignatureStatuses`, and links Solscan.

| Alert fires | Opens already priced (`-0.02%`) | Wallet signed (devnet, not sent) |
|:-:|:-:|:-:|
| ![Alert](docs/screenshots/screenshot-6-alert.png) | ![Auto exit cost](docs/screenshots/screenshot-7-auto-exit.png) | ![Signed](docs/screenshots/screenshot-5-exit.png) |

## Verify it yourself on an emulator (about 10 minutes)

1. Start an Android emulator (API 34) and install the official [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases) (`fakewallet-v1-release.apk`) and [`pocketpulse-v1.1.1.apk`](https://github.com/crypto-mma/pocket-pulse/releases/tag/v1.1.1) via `adb install -r pocketpulse-v1.1.1.apk`.
2. Open PocketPulse (cluster defaults to **Devnet**) and tap **Connect MWA**. Fake Wallet verifies [`/.well-known/assetlinks.json`](https://pocketpulse-api.vercel.app/.well-known/assetlinks.json) against the release APK certificate and displays `Status: Verification successful`. Tap **AUTHORIZE**.
3. Open the **Alerts** tab and tap **Evaluate Now & Trigger Android Alert**. The default rule `SKR price >= $0.005` fires on live CoinGecko data.
4. Pull down the notification shade and tap **[Exit to USDC]**. The Action screen opens with the exit cost already computed.
5. Tap **Sign swap via MWA (not broadcast)** and press **AUTHORIZE** to see `Swap signed by your wallet (not sent)`. Repeat and press **DECLINE** to see the signing-cancelled notice stating that nothing was sold.

## Honest limits

- **Not tested on physical Seeker hardware or a physical Android phone**, and not tested with Phantom, Solflare, or Seed Vault. Only Android Emulator (API 34) with the official MWA Fake Wallet has been verified.
- **No mainnet swap broadcast is demonstrated.** The send and confirmation code exists behind Settings -> Mainnet ([`exit-actions.ts`](app/src/features/pocketpulse/exit-actions.ts#L35-L80)), but no real-funds mainnet swap has been executed in our testing.
- **Manual trigger in the demo video.** The video fires the alert with **Evaluate Now** rather than waiting for Android's periodic background job (`minimumInterval: 15` minutes).
- **24h change vs cost-basis PnL.** The live Vercel proxy runs in `coingecko-analyst` mode (`GET /api/v1/health`, `/token/{mint}/shield`, `/skr/overview`, and `/exit/quote` all return live CoinGecko Analyst data). On `/api/v1/wallet/:addr/pulse`, if CoinGecko's onchain wallet PnL endpoint does not return cost-basis data for an address or plan tier, the proxy falls back to Solana mainnet RPC plus CoinGecko pricing and labels the UI `24h change` instead of fabricating cost-basis PnL.
- **Self-hosted keyless fallback.** When `/backend` runs locally without `COINGECKO_API_KEY`, `GET /api/v1/health` reports `coingecko-public-fallback`. Public CoinGecko and GeckoTerminal endpoints are rate-limited, so the proxy caches responses, falls back to stale entries, and keeps known token symbols on brief 429 responses.

## How CoinGecko API is used

All CoinGecko requests run through [`/backend`](backend/) so zero API keys ship in the Android APK.

| Proxy route | CoinGecko API upstream | Cache TTL | Source code | App surface |
|---|---|---|---|---|
| `GET /api/v1/exit/quote` | `/simple/token_price/solana` (aggregated market price + 24h change) and `/onchain/networks/solana/tokens/{mint}` (decimals, liquidity, fallback price) | 10 s price, 5 m token meta, `no-store` Jupiter quote | [`coingecko.ts#L260-L315`](backend/src/coingecko.ts#L260-L315), [`exit.ts#L89-L156`](backend/src/exit.ts#L89-L156), [`app.ts#L237-L353`](backend/src/app.ts#L237-L353) | **Exit to USDC** card |
| `GET /api/v1/token/:mint/shield` | `/onchain/networks/solana/tokens/{mint}?include=top_pools`, `/info` (GT Score, Mint/Freeze, Honeypot, holder distribution), `/top_holders` (Analyst), `/pools/{pool}/ohlcv/hour` | 30 s response, 60 s upstream | [`coingecko.ts#L400-L602`](backend/src/coingecko.ts#L400-L602), [`shield.ts#L19-L229`](backend/src/shield.ts#L19-L229) | **Token Shield X-Ray** and Share Sheet |
| `GET /api/v1/wallet/:addr/pulse` | `/onchain/wallets/{addr}/pnl`, `/balances`, `/trades` (Analyst) or `/tokens/multi?include=top_pools` and `/simple/price` (public fallback) | 30 s response, 30 to 60 s upstream | [`coingecko.ts#L605-L817`](backend/src/coingecko.ts#L605-L817), [`app.ts#L193-L221`](backend/src/app.ts#L193-L221) | **Pulse Tab** and **4x2 Widget** |
| `GET /api/v1/skr/overview` | Live `$SKR` (`SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`) price, 24h change, liquidity, holders, Top 10/40 share, GT Score | 60 s | [`coingecko.ts#L319-L398`](backend/src/coingecko.ts#L319-L398) | **`$SKR` Card** and **4x2 Widget** |
| `POST /api/v1/alerts/evaluate` | Live token price, 24h percent change, and Top 10 holder concentration | 15 s snapshot, 30 to 60 s upstream | [`coingecko.ts#L923-L1009`](backend/src/coingecko.ts#L923-L1009), [`app.ts#L355-L383`](backend/src/app.ts#L355-L383) | **On-device alerts** and background task |

Every in-app data screen displays a clickable `"Powered by CoinGecko API"` link to `https://www.coingecko.com/en/api` ([`coingecko-attribution.tsx`](app/src/features/pocketpulse/ui/coingecko-attribution.tsx)). The Android 4x2 Home Screen Widget displays `"Data by CoinGecko API"` and opens the app on tap ([`PocketPulseWidget.tsx`](app/src/features/pocketpulse/widget/PocketPulseWidget.tsx#L171-L178)).

## Deterministic guards and failure handling

- **Exit cost gate (`backend/src/exit.ts#L17-L143`)**: separates `fair` (`<= 2%`), `caution` (`2% to 5%`), `costly` (`> 5%`, red sign button with dollar cost), and `no-reference` (never claims fairness when CoinGecko has no price).
- **Pre-sign settlement checks (`backend/src/app.ts#L304-L320`, `backend/src/exit.ts#L273-L293`)**: checks connected wallet's mainnet token balance and runs `simulateTransaction` before MWA opens.
- **Blockhash expiry guard (`app/src/features/pocketpulse/ui/exit-to-usdc-card.tsx#L105-L113`)**: automatically rebuilds quotes older than 30 seconds before requesting a signature.
- **Wallet decline recovery (`app/src/features/pocketpulse/ui/exit-to-usdc-card.tsx#L133-L135`)**: declining in MWA clears busy state and shows a signing-cancelled notice ("nothing was sold").
- **Shield compound risk cap (`backend/src/shield.ts#L187-L201`)**: active mint authority plus Top 10 holder concentration `>= 50%` triggers `Insider Supply Control` danger, and any danger signal caps the grade at C (score `<= 69`).
- **Edge-triggered background alerts (`app/src/features/pocketpulse/notifications.ts#L16-L25`)**: notifies once per threshold crossing and re-arms after the condition clears.
- **Input bounds and rate limits (`backend/src/app.ts#L55-L67`, `backend/src/app.ts#L244-L263`, `backend/src/app.ts#L367-L380`)**: 120 req/min/IP sliding window, Base58 32-byte address checks, USDC-to-USDC rejection, upper bounds on `usd` (`<= 1,000,000`) and `amount` (`<= 1e12`), safe `toBaseUnits` overflow guard, and strict alert rule type/threshold validation.

## Measured proxy benchmark (`make bench`)

Reproducible live measurement against `https://pocketpulse-api.vercel.app` (`mode=coingecko-analyst`, measured `2026-12-10T09:51:48Z`, saved in [`bench/results.json`](bench/results.json), methodology and limits in [`bench/README.md`](bench/README.md) and [`bench/baseline.md`](bench/baseline.md)):

| Endpoint | Runs (`n`) | Failures | Mean (ms) | p50 (ms) | p95 (ms) | Live output snapshot |
|---|---:|---:|---:|---:|---:|---|
| `GET /api/v1/health` | 5 | 0 | 287.8 | 274.3 | 430.2 | `mode=coingecko-analyst` |
| `GET /.well-known/assetlinks.json` | 5 | 0 | 61.0 | 20.5 | 237.1 | `com.pocketpulse.solana` cert match |
| `GET /api/v1/exit/quote` (`$25 SKR`, `no-store`) | 5 | 0 | 258.8 | 238.4 | 310.0 | `verdict=fair`, `0.19%` cost, `$24.95` USDC (`Byreal`) |
| `GET /api/v1/token/{SKR}/shield` | 5 | 0 | 55.9 | 17.0 | 218.3 | `grade=D` (`53/100`), `top10=61.45%`, `supply_control` |
| `POST /api/v1/alerts/evaluate` | 5 | 0 | 214.4 | 215.2 | 223.7 | `triggered=1` (`SKR >= $0.005`) |
| `GET /api/v1/skr/resolve/jup.skr` | 5 | 0 | 97.8 | 12.1 | 257.0 | `8BbFNxRr...N94orf` |
| **Overall** | **30** | **0** | **162.6** | **212.4** | **310.0** | `make bench` exit code 0 |

Cached read routes (`shield`, `skr/resolve`, `assetlinks`) drop to 12 to 21 ms p50 at Vercel's edge after the cold upstream call (~218 ms p95 on `shield`), while `exit/quote` sends `Cache-Control: no-store` so every call queries Jupiter live (~238 ms p50).

## Built during this hackathon (commit boundary)

- **Template base**: scaffolded from the official Solana Mobile `expo-kit-wallet` template (`@solana/kit`, `@wallet-ui/react-native-kit`, cluster/wallet boilerplate under `app/src/features/{cluster,core,settings,shell,tools,wallet}`).
- **Built for this hackathon (`ed5d488` on 2026-12-07 through HEAD)**: the entire stateless proxy in `backend/`, all PocketPulse mobile screens and features (`app/src/features/pocketpulse/`, `app/src/app/{index,shield,alerts,action,settings,_layout}.tsx`), the 4x2 Android Home Screen Widget, native Android plugins (`withShareIntent`, `withNotificationIcon`, `withReleaseSigning`), `dapp-store/` publishing assets, and `bench/`.
- **Single-track submission**: entered only in **Long Tail: Seeker Mobile Apps with Coingecko Data** (not Consumer Apps or any other track).

## Security: zero API keys in APK

- `COINGECKO_API_KEY` lives only in server-side environment variables on our live Vercel deployment (`mode: coingecko-analyst`) or Cloudflare Worker Secrets, never in `app/` or git.
- Static scan of the release APK bundle (`pocketpulse-v1.1.1.apk`):

```bash
unzip -p pocketpulse-v1.1.1.apk assets/index.android.bundle | strings | grep -iE 'CG-[A-Za-z0-9]{15,}|x-cg-pro-api-key|x-cg-demo-api-key' | wc -l
# Result: 0
```

- Git history scan for CoinGecko API key values (note: the HTTP header name `x-cg-pro-api-key` appears only in server-side `backend/src/coingecko.ts`):

```bash
git log -p -G 'CG-[A-Za-z0-9]{15,}' | wc -l
# Result: 0
```

- Release signing certificate verified via `apksigner verify --print-certs pocketpulse-v1.1.1.apk`: `CN=PocketPulse, OU=SolanaMobile, O=PocketPulse, L=Seoul, ST=Seoul, C=KR`, SHA-256 `1a28426179604a544645f18f3bd260aae442d22b285f6f9c34425781c733ed8b` (matching `/.well-known/assetlinks.json`).

## Repository layout

```text
pocket-pulse/
├── app/                # Expo React Native Android app (MWA, 4x2 Widget, Notifee, Share Sheet)
├── backend/            # Stateless Hono CoinGecko proxy (Vercel + Cloudflare Worker + Node)
├── bench/              # Reproducible live proxy benchmark (bench.mjs, results.json, baseline.md)
├── dapp-store/         # Solana dApp Store config.yaml + icon, banner, and v1.1.1 screenshots
├── docs/               # Privacy policy, demo script, submission draft, v1.1.1 screenshots
├── Makefile            # make bench / make test
├── .env.example        # Keyless environment template
└── README.md
```

## Setup and local development

### 1. Environment variables

Copy [`.env.example`](.env.example) (never commit real `.env` files):

```bash
cp .env.example .env
```

- `COINGECKO_API_KEY` goes only in `/backend` (configured server-side on our live Vercel deployment for `coingecko-analyst` mode; local self-hosting also works keyless via public fallback).
- `EXPO_PUBLIC_PROXY_BASE_URL` is the public HTTPS URL of `/backend` (no secrets).

### 2. Run and test the backend proxy (`/backend`)

```bash
cd backend
npm install
npm test          # 15 Vitest tests (Ed25519 SIWS, Shield risk, Exit cost, Jupiter round-trip, guards, assetlinks)
npm run typecheck
PORT=8799 npm run dev
```

Deploy to Vercel (`vercel deploy --prod`) or Cloudflare Workers (`wrangler secret put COINGECKO_API_KEY && wrangler deploy`).

### 3. Build and run the Android app (`/app`)

Prerequisites: Node 22+, Java 17, Android SDK (`ANDROID_HOME`), Android Emulator (API 34+) or Android/Seeker device, and `fakewallet-v1-release.apk`.

```bash
cd app
npm install
npx tsc --noEmit
npx expo prebuild -p android

cd android
POCKETPULSE_KEYSTORE_PATH=/path/to/release.keystore \
POCKETPULSE_KEYSTORE_PASSWORD=*** \
POCKETPULSE_KEY_ALIAS=pocketpulse \
POCKETPULSE_KEY_PASSWORD=*** \
./gradlew assembleRelease

adb install -r app/build/outputs/apk/release/app-release.apk
```

## Changelog

- **v1.1.1 (2026-12-10)**: Verifiable MWA identity via `/.well-known/assetlinks.json`; Alerts screen copy updated to "On-device alerts"; exit quote retains token symbol during GeckoTerminal rate limits.
- **v1.1.0 (2026-12-09)**: Added Exit to USDC (Jupiter route + CoinGecko fair-price check + mainnet simulation + MWA signing); added compound insider-supply danger signal and grade C cap in Shield; switched fallback labels to `24h change`; added monochrome notification icon.
- **v1.0.0 (2026-12-07)**: Initial release APK with Pulse dashboard, 4x2 Android Home Screen Widget, Token Shield X-Ray, Android Share Sheet intent filter, Notifee alerts, SIWS + SGT verification, and `.skr` resolution.

## License

MIT. See [`LICENSE`](LICENSE). Market and token security data provided by [CoinGecko API](https://www.coingecko.com/en/api).
