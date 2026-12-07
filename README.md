# PocketPulse

> **Put your Solana wallet's real-time PnL, whale-drain shield, and `$SKR` pulse right on your Android home screen — with actionable push alerts, Share Sheet X-Ray, and 1-tap Mobile Wallet Adapter (MWA) profit-lock.**

Built natively for Android and **Solana Seeker** using the official `expo-kit-wallet` template (`@solana/kit` + `@wallet-ui/react-native-kit`) and powered by **CoinGecko API** through a zero-key-leak stateless HTTPS proxy.

[![Powered by CoinGecko API](https://img.shields.io/badge/Data-Powered%20by%20CoinGecko%20API-8DC63F?style=flat-square)](https://www.coingecko.com/en/api)
[![Solana Mobile MWA](https://img.shields.io/badge/Solana%20Mobile-MWA%20%2B%20Seeker%20Ready-14F195?style=flat-square)](https://docs.solanamobile.com)
[![Zero API Keys in APK](https://img.shields.io/badge/Security-0%20API%20Keys%20in%20APK-0EA5E9?style=flat-square)](#security-zero-api-keys-in-apk)

---

## Screenshots (Live Release APK on Android Emulator + Fake Wallet)

| Home Screen Widget (4×2) | Pulse Dashboard + MWA | Token Shield + 24h OHLCV | Notifee Alert + Action | MWA Profit-Lock & SIWS |
| :---: | :---: | :---: | :---: | :---: |
| ![Widget](docs/screenshots/widget-homescreen.png) | ![Pulse](docs/screenshots/screenshot-1-pulse.png) | ![Shield](docs/screenshots/screenshot-2-shield.png) | ![Alerts](docs/screenshots/screenshot-3-alerts.png) | ![Action](docs/screenshots/screenshot-4-action.png) |

---

## Installable Release APK

- **Standalone Signed Release APK**: `pocketpulse-v1.0.0.apk` *(attach to GitHub Release `v1.0.0` before submission — runs standalone with Metro stopped)*
- **Package ID**: `com.pocketpulse.solana`
- **Release Signer**: `CN=PocketPulse, OU=SolanaMobile, O=PocketPulse` (non-debug release keystore)
- **Live Backend Proxy**: `https://pocketpulse-api.vercel.app` (`GET /api/v1/health`)
- **Works on**: Android Emulator + official `fakewallet-v1-release.apk`, Solana Seeker (Seed Vault), Phantom, Solflare, Jupiter Mobile

---

## Why Only on a Phone? (Mobile-Native Android Features)

1. **Android Home Screen Widget (`4×2`)** — Built with `react-native-android-widget`. Lives directly on your Android launcher with live portfolio USD value, 24h/unrealized PnL pill, `$SKR` price & 24h %, top mover, active guardrail count, refresh button, and `"Data by CoinGecko API"` attribution. Tapping opens the app immediately.
2. **Actionable Android System Notifications** — Built with `@notifee/react-native` + `expo-background-task`. Evaluates live CoinGecko prices/volatility/whale thresholds and posts a high-priority heads-up notification with **`[Profit-Lock via MWA]`** and **`[Inspect Shield]`** buttons that deep-link straight into the signing or shield screen.
3. **Android Share Sheet (`ACTION_SEND`) Integration** — Share any message containing a Solana mint address from Telegram, X, or Chrome to **PocketPulse** to jump straight into **Token Shield X-Ray** (`Mint/Freeze`, Top 40 whale concentration, GT Score, 24h SVG OHLCV chart).
4. **Zero-Empty-State First Launch** — Combines **Live Mainnet Lens** (`Live Mainnet Read-Only` badge with curated active Mainnet wallets and `.skr` lookup like `jup.skr`) with full **Devnet/Mainnet MWA** wallet signing so judges experience live data immediately even with a fresh 0-SOL Fake Wallet.

---

## How Coingecko API is Used

All CoinGecko calls flow through the stateless proxy in [`/backend`](backend/) so **zero API keys ever ship inside the Android APK**.

| Proxy Route | CoinGecko API Upstream (`COINGECKO_API_KEY` Analyst / Public Fallback) | Cache TTL | App Surface |
|---|---|---|---|
| `GET /api/v1/wallet/:addr/pulse` | `/onchain/wallets/{addr}/pnl`, `/balances`, `/trades` (Analyst) + GeckoTerminal `/tokens/multi?include=top_pools` & CoinGecko `/simple/price` fallback | 30–60s | **Pulse Tab** + **4×2 Home Widget** |
| `GET /api/v1/token/:mint/shield` | `/onchain/networks/solana/tokens/{mint}?include=top_pools`, `/info` (GT Score, Mint/Freeze, Honeypot, holder distribution), `/top_holders`, `/pools/{pool}/ohlcv/hour` | 30–60s | **Token Shield X-Ray** + **Share Sheet** |
| `GET /api/v1/skr/overview` | Live `$SKR` (`SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`) price, 24h change, liquidity, holders, Top 10/40 whales, GT Score | 60s | **`$SKR` Seeker Pulse Card** + **Widget** |
| `POST /api/v1/alerts/evaluate` | Live token price, 24h % change, and Top 10 holder concentration checks | 15–30s | **Notifee Guardrail Alerts** + **Background Task** |

Every data screen and the Android Home Screen Widget display clickable `"Powered by CoinGecko API"` / `"Data by CoinGecko API"` attribution linking to `https://www.coingecko.com/en/api`.

---

## How Solana Mobile is Used

- **Official Template Foundation**: Scaffolded with `npx solana-mobile@latest create app --template expo-kit-wallet` (`@solana/kit` + `@wallet-ui/react-native-kit` + Uniwind).
- **Standard Mobile Wallet Adapter (MWA)**: Connects, reauthorizes across restarts, signs SIWS messages (`signMessages`), signs compiled Solana v0 transactions (`signTransactions`), and signs + broadcasts on-chain SOL transfers with Memo (`signAndSendTransactionMessageWithSigners`) — working cleanly across **Fake Wallet (Emulator)**, **Seeker Seed Vault**, **Phantom**, and **Solflare**.
- **On-Chain Profit-Lock + CoinGecko Memo**: Combines `@solana-program/system` (`getTransferSolInstruction`) + `@solana-program/memo` (`getAddMemoInstruction`) to send SOL to a cold vault or resolved `.skr` domain while permanently logging `PocketPulse|ProfitLock|<SYM>|$<CG_LIVE_PRICE>|<UTC_ISO>|via-CoinGecko` on Solana (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`).
- **Seeker Ecosystem Stack**:
  - **Server-Side Ed25519 SIWS + Seeker Genesis Token (SGT)** verification (`POST /api/v1/seeker/verify-sgt` using `@noble/curves/ed25519` + `@solana-mobile/skr-genesis-token` for Token-2022 Group `GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te`) unlocks **3 → 10 guardrail slots**.
  - **`.skr` Domain Resolution**: Forward & reverse resolution via `@solana-mobile/skr-domain` (verified live on `jup.skr` → `8BbFNxRrE7mzSA85j6rfqrgYqMRapowfDknN36N94orf`).
  - **`$SKR` Live Telemetry**: Dedicated `$SKR` card + Home Widget pin + 48h staking epoch info.
  - **dApp Store Publishing Ready**: Signed release APK + [`dapp-store/config.yaml`](dapp-store/config.yaml) + 512×512 icon, 1200×600 banner, and 4 live screenshots.

---

## Security: Zero API Keys in APK

- `COINGECKO_API_KEY` lives **only** in backend server environment variables (Vercel Env / Cloudflare Worker Secret).
- Static scan on the built Release APK (`unzip -p pocketpulse-v1.0.0.apk assets/index.android.bundle | strings | grep -iE 'CG-[A-Za-z0-9]{15,}|x-cg-pro-api-key|x-cg-demo-api-key'`) returns **0 hits**.
- Git commit history scan returns **0 hits**.

---

## Repository Layout

```text
pocket-pulse/
├── app/                # Expo React Native Android app (expo-kit-wallet + Widget + Notifee + Share Sheet)
├── backend/            # Stateless Hono CoinGecko Analyst proxy (Vercel + Cloudflare Worker + Node)
├── dapp-store/         # Solana dApp Store config.yaml + icon/banner/screenshots
├── docs/               # Privacy policy, submission form draft, screenshots
├── .env.example        # Keyless environment template
└── README.md
```

---

## Setup & Local Development

### 1. Environment Variables

Copy `.env.example` (never commit real `.env` files):

```bash
cp .env.example .env
```

See [`.env.example`](.env.example):
- `COINGECKO_API_KEY` — set **only** in `/backend` (optional; public GeckoTerminal/CoinGecko fallback works immediately and upgrades seamlessly to Analyst Pro when injected).
- `EXPO_PUBLIC_PROXY_BASE_URL` — public HTTPS URL of your `/backend` proxy (no secrets).

### 2. Run & Test the Backend Proxy (`/backend`)

```bash
cd backend
npm install
npm test          # Vitest unit tests (Ed25519 SIWS, Shield grading, alert evaluation, TTL cache)
PORT=8799 npm run dev
```

Deploy to Vercel (`vercel deploy --prod`) or Cloudflare Workers (`wrangler secret put COINGECKO_API_KEY && wrangler deploy`).

### 3. Build & Run the Android App (`/app`)

Prerequisites: Node 22+, Java 17, Android SDK (`ANDROID_HOME`), Android Emulator (API 34+) or Seeker/Android device + `fakewallet-v1-release.apk`.

```bash
cd app
npm install
npx tsc --noEmit
npx expo prebuild -p android

# Build standalone signed Release APK (runs without Metro):
cd android
POCKETPULSE_KEYSTORE_PATH=/path/to/release.keystore \
POCKETPULSE_KEYSTORE_PASSWORD=*** \
POCKETPULSE_KEY_ALIAS=pocketpulse \
POCKETPULSE_KEY_PASSWORD=*** \
./gradlew assembleRelease

# Install Release APK on Android Emulator / Seeker:
adb install -r app/build/outputs/apk/release/app-release.apk
```

---

## License

MIT — see [`LICENSE`](LICENSE). Data provided by [CoinGecko API](https://www.coingecko.com/en/api).
