# PocketPulse

> **Your Solana bags on your Android home screen — and when an alert fires, one tap to exit to USDC at a price CoinGecko says is fair, signed with Mobile Wallet Adapter.**

Built natively for Android and **Solana Seeker** using the official `expo-kit-wallet` template (`@solana/kit` + `@wallet-ui/react-native-kit`) and powered by **CoinGecko API** through a zero-key-leak stateless HTTPS proxy.

[![Powered by CoinGecko API](https://img.shields.io/badge/Data-Powered%20by%20CoinGecko%20API-8DC63F?style=flat-square)](https://www.coingecko.com/en/api)
[![Solana Mobile MWA](https://img.shields.io/badge/Solana%20Mobile-MWA%20%2B%20Seeker%20Ready-14F195?style=flat-square)](https://docs.solanamobile.com)
[![Zero API Keys in APK](https://img.shields.io/badge/Security-0%20API%20Keys%20in%20APK-0EA5E9?style=flat-square)](#security-zero-api-keys-in-apk)

## Demo video (2:45, emulator + Fake Wallet, devnet)

**▶ Watch: `<video link — added at submission>`**

One continuous take on the Android Emulator with the official MWA **Fake Wallet**: live CoinGecko data → guardrail alert → tap **[Exit to USDC]** → exit already priced against CoinGecko (fair, −0.02%) → wallet signs the real Jupiter swap over MWA → wallet declines → "nothing was sold" → Token Shield. **Devnet, nothing is broadcast, no real funds move**; the video says so on every frame. Script, timings and what is real vs. not: [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md). The APK in the video is byte-identical to the [v1.1.1 release](https://github.com/f-lab-jd/pocket-pulse/releases/tag/v1.1.1) (SHA-256 `9c68ee8e…91eacfce`).

### Verify it yourself on an emulator (about 10 minutes)

1. Start an Android emulator (API 34) and install the official [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases) (`fakewallet-v1-release.apk`) and [`pocketpulse-v1.1.1.apk`](https://github.com/f-lab-jd/pocket-pulse/releases/tag/v1.1.1): `adb install -r pocketpulse-v1.1.1.apk`.
2. Open PocketPulse (cluster is **Devnet** by default) → **Connect MWA**. Fake Wallet shows `Status: Verification successful` (it checks our [Digital Asset Links](https://pocketpulse-api.vercel.app/.well-known/assetlinks.json) against the APK signature) → **AUTHORIZE**.
3. **Alerts** tab → **Evaluate Now & Trigger Android Alert**. The default rule `SKR price ≥ $0.005` fires on live CoinGecko data.
4. Pull down the notification shade → **[Exit to USDC]**. The Action screen opens with the exit cost already fetched.
5. **Sign swap via MWA (not broadcast)** → **AUTHORIZE** → "Swap signed by your wallet (not sent)". Repeat and press **DECLINE** to see "nothing was sold".

### Honest limits

- **Not tested on a physical Seeker or Android phone**, and not with Phantom, Solflare or Seed Vault. Only the emulator + Fake Wallet path is verified.
- **The mainnet path is not demonstrated**: no swap has been broadcast from the app on mainnet in our testing. The send-and-confirm code exists (Settings → Mainnet) but is unverified end to end.
- The alert in the video is fired with the manual **Evaluate Now** button; the background check runs every 15 min or more and is not shown firing on its own.
- Without a CoinGecko Analyst key the Pulse card shows 24h change, not cost-basis PnL. Public CoinGecko and Jupiter endpoints are rate-limited.

---

## Screenshots (Live Release APK on Android Emulator + Fake Wallet)

| Home Screen Widget (4×2) | Pulse Dashboard + MWA | Token Shield + 24h OHLCV | Notifee Alert + Action | Exit to USDC + SIWS |
| :---: | :---: | :---: | :---: | :---: |
| ![Widget](docs/screenshots/widget-homescreen.png) | ![Pulse](docs/screenshots/screenshot-1-pulse.png) | ![Shield](docs/screenshots/screenshot-2-shield.png) | ![Alerts](docs/screenshots/screenshot-3-alerts.png) | ![Action](docs/screenshots/screenshot-4-action.png) |

---

## Installable Release APK

- **Standalone Signed Release APK**: [`pocketpulse-v1.1.1.apk`](https://github.com/f-lab-jd/pocket-pulse/releases/tag/v1.1.1) (runs standalone, no Metro). Previous: [`v1.1.0`](https://github.com/f-lab-jd/pocket-pulse/releases/tag/v1.1.0), [`v1.0.0`](https://github.com/f-lab-jd/pocket-pulse/releases/tag/v1.0.0)
- **Package ID**: `com.pocketpulse.solana`
- **Release Signer**: `CN=PocketPulse, OU=SolanaMobile, O=PocketPulse` (non-debug release keystore)
- **Live Backend Proxy**: `https://pocketpulse-api.vercel.app` (`GET /api/v1/health`)
- **Tested on**: Android Emulator (API 34) + official `fakewallet-v1-release.apk`. Any MWA wallet should work (standard Mobile Wallet Adapter), but other wallets and a physical Seeker have not been tested by us yet.

---

## The one flow that matters: alert → fair exit → signed

1. An Android notification fires from the on-device background check (every 15 min or more; once per crossing, re-armed when the condition clears) when price, 24h move or top-10 holder concentration crosses your threshold on live CoinGecko data.
2. Tap **[Exit to USDC]** on the notification (flow: notification → exit cost → sign). The Action screen opens with the exit cost **already fetched**, no extra tap. PocketPulse asks Jupiter for the best route from that token to USDC, sized from **your mainnet holding** (25% / 50% / All) or in USD if you hold none.
3. Before you sign, you see what selling costs **you**: the USDC the route pays vs what the same tokens are worth at **CoinGecko's aggregated market price** (`/simple/token_price`, fetched fresh), in dollars and percent:
   - **Fair exit** (≤ 2%) · **Costs you 2–5%** · **Expensive exit** (> 5%: the button turns red and states the dollar cost). If the token is down 30%+ in 24h, the copy also says waiting is a risk.
   - The unsigned swap is **simulated on mainnet** first, so a wallet that can't settle it is told before signing.
4. Your wallet signs the Jupiter v0 transaction over **Mobile Wallet Adapter**. On mainnet PocketPulse sends it, waits for confirmation and links Solscan. Quotes older than 30 s are rebuilt before the wallet is asked (blockhash expiry). On devnet (the default for testing with the Fake Wallet) the wallet signs the real route but nothing is sent, and the app says so.

| Alert fires | Opens already priced | Wallet signed |
|:-:|:-:|:-:|
| ![Alert](docs/screenshots/screenshot-6-alert.png) | ![Auto exit cost](docs/screenshots/screenshot-7-auto-exit.png) | ![Signed](docs/screenshots/screenshot-5-exit.png) |

## Why Only on a Phone? (Mobile-Native Android Features)

1. **Android Home Screen Widget (`4×2`)** — Built with `react-native-android-widget`. Lives directly on your Android launcher with live portfolio USD value, 24h change pill, `$SKR` price & 24h %, top mover, active guardrail count, refresh button, and `"Data by CoinGecko API"` attribution. Tapping opens the app immediately.
2. **Actionable Android System Notifications** — Built with `@notifee/react-native` + `expo-background-task`. Evaluates live CoinGecko prices/volatility/whale thresholds and posts a high-priority heads-up notification with **`[Exit to USDC]`** and **`[Inspect Shield]`** buttons that deep-link straight into the exit quote or the shield screen.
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
| `GET /api/v1/exit/quote` | `/simple/token_price/solana` (aggregated market price + 24h change, 10 s) and `/onchain/networks/solana/tokens/{mint}` (decimals, liquidity; price fallback), compared with a Jupiter route to USDC → execution cost and `fair` / `caution` / `costly` verdict, mainnet simulation, unsigned swap tx | 10s | **Exit to USDC card** (Action tab, notification, Shield) |
| `POST /api/v1/alerts/evaluate` | Live token price, 24h % change, and Top 10 holder concentration checks | 15–30s | **Notifee Guardrail Alerts** + **Background Task** |

**PnL honesty:** without an Analyst key the proxy runs in public-fallback mode and the Pulse card and widget show the **24h change** of current holdings, labelled as such (not cost-basis PnL). With `COINGECKO_API_KEY` set, the same card switches to CoinGecko's wallet PnL and is labelled *Unrealized PnL* / *Realized PnL*. `GET /api/v1/health` reports which mode is live.

Every data screen and the Android Home Screen Widget display clickable `"Powered by CoinGecko API"` / `"Data by CoinGecko API"` attribution linking to `https://www.coingecko.com/en/api`.

---

## What changed in v1.1.1 (2026-12-10)

- MWA identity is now verifiable: the identity URI serves `/.well-known/assetlinks.json` for `com.pocketpulse.solana` and the release certificate, so wallets that check Digital Asset Links (e.g. Fake Wallet) show the dApp as verified.
- Alerts screen copy says "On-device alerts" (they are local Android notifications from an on-device check, not server push).
- Exit quote keeps the token symbol when CoinGecko's public onchain endpoint is briefly rate-limited.

## What changed in v1.1.0 (2026-12-09)

- **Exit to USDC**: Jupiter route + CoinGecko fair-price verdict + MWA signing, reachable from the notification action, the Shield screen and the Action tab.
- Shield: a live mint authority combined with top-10 holders above 50% is now a danger signal, and any danger signal caps the grade at C.
- Labels: the fallback card says "24h change" instead of PnL; the memo transfer is called a vault transfer; preset wallets use neutral names; the Jupiter-address preset was removed.
- Notifications use a monochrome status-bar icon.

## How Solana Mobile is Used

- **Official Template Foundation**: Scaffolded with `npx solana-mobile@latest create app --template expo-kit-wallet` (`@solana/kit` + `@wallet-ui/react-native-kit` + Uniwind).
- **Standard Mobile Wallet Adapter (MWA)**: Connects, reauthorizes across restarts, signs SIWS messages (`signMessages`), signs compiled Solana v0 transactions (`signTransactions`), and signs + broadcasts on-chain SOL transfers with Memo (`signAndSendTransactionMessageWithSigners`) — verified end to end with the **Fake Wallet** on the Android Emulator.
- **Exit to USDC (Jupiter v0 swap, signed via MWA)**: the proxy returns Jupiter's unsigned v0 transaction for the connected wallet; the app decodes it with `@solana/kit` (`getTransactionDecoder`), signs with MWA `signTransactions`, and on mainnet broadcasts it with `sendTransaction`.
- **Vault transfer + CoinGecko Memo (devnet-friendly)**: Combines `@solana-program/system` (`getTransferSolInstruction`) + `@solana-program/memo` (`getAddMemoInstruction`) to send SOL to your own cold wallet or `.skr` domain while logging `PocketPulse|ProfitLock|<SYM>|$<CG_LIVE_PRICE>|<UTC_ISO>|via-CoinGecko` on Solana (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`).
- **Seeker Ecosystem Stack**:
  - **Server-Side Ed25519 SIWS + Seeker Genesis Token (SGT)** verification (`POST /api/v1/seeker/verify-sgt` using `@noble/curves/ed25519` + `@solana-mobile/skr-genesis-token` for Token-2022 Group `GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te`) unlocks **3 → 10 guardrail slots**.
  - **`.skr` Domain Resolution**: Forward & reverse resolution via `@solana-mobile/skr-domain` (verified live on `jup.skr` → `8BbFNxRrE7mzSA85j6rfqrgYqMRapowfDknN36N94orf`).
  - **`$SKR` Live Telemetry**: Dedicated `$SKR` card (price, liquidity, holders, top-10 share, GT score) + Home Widget pin.
  - **dApp Store Publishing Ready**: Signed release APK + [`dapp-store/config.yaml`](dapp-store/config.yaml) + 512×512 icon, 1200×600 banner, and 4 live screenshots.

---

## Security: Zero API Keys in APK

- `COINGECKO_API_KEY` lives **only** in backend server environment variables (Vercel Env / Cloudflare Worker Secret).
- Static scan on the built Release APK (`unzip -p pocketpulse-v1.1.1.apk assets/index.android.bundle | strings | grep -iE 'CG-[A-Za-z0-9]{15,}|x-cg-pro-api-key|x-cg-demo-api-key'`) returns **0 hits**.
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
