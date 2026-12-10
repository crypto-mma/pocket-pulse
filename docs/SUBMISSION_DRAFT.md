# PocketPulse: Superteam Earn Submission Draft (8 Official Fields)

Track: **Long Tail: Seeker Mobile Apps with Coingecko Data** (`long-tail-seeker-mobile-apps-with-coingecko-data`)
Deadline: **2026-12-16 08:59:59 KST** (`2026-12-15T23:59:59.000Z`)
Account Policy: `HUMAN_ONLY` (JD must submit directly via JD's human Superteam Earn account; do NOT submit to Consumer Apps track).

---

## Field 1: Public GitHub Repository
`https://github.com/crypto-mma/pocket-pulse`

## Field 2: Link to Installable APK
`https://github.com/crypto-mma/pocket-pulse/releases/download/v1.1.1/pocketpulse-v1.1.1.apk`
*(Signed release APK, `CN=PocketPulse, OU=SolanaMobile`, 0 CoinGecko API keys in the bundle. SHA-256 `9c68ee8e8f6fd40cdd78169cecc1eefa970e47f7e3ee663811309aca91eacfce` is listed in the release notes and verified by `/.well-known/assetlinks.json`.)*

## Field 3: Demo Video (<= 3 minutes showing real wallet flow)
`https://youtu.be/0AdhztKw8IQ`
*(2:47, 1920x1080, verified accessible without login. The video has ElevenLabs `jd-ko` English narration, calm background music, and burned-in English captions. Recorded in one continuous take on Android Emulator + Fake Wallet on devnet with nothing broadcast and an honest frame badge on every frame: live CoinGecko Pulse, MWA connect (`Verification successful`), guardrail alert, [Exit to USDC], fair exit `-0.02%`, Fake Wallet signs the real Jupiter swap without sending, wallet decline shows "nothing was sold", and Token Shield grades SKR as D `53/100`. Script and scope: `docs/DEMO_SCRIPT.md`.)*

## Field 4: Project Name and One-Line Pitch
**PocketPulse**: Native Android and Solana Seeker portfolio guardrail app. Holdings stay on your home screen, and when a CoinGecko alert fires, tapping Exit to USDC grades a Jupiter exit against CoinGecko's market price before you sign with Mobile Wallet Adapter.

## Field 5: What role does Coingecko API play in your project?
CoinGecko decides when you act and whether selling is fair. All CoinGecko requests go through our stateless HTTPS proxy (`https://pocketpulse-api.vercel.app`), which is deployed live in `coingecko-analyst` mode with the CoinGecko Analyst key stored server-side on Vercel and zero API keys in the APK. Judges can verify HTTP 200 live responses directly in a browser with no login or wallet:

- Proxy health (`mode: coingecko-analyst`, HTTP 200): `https://pocketpulse-api.vercel.app/api/v1/health`
- Live `SKR` Token Shield X-Ray (`coingecko-analyst`, HTTP 200): `https://pocketpulse-api.vercel.app/api/v1/token/SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3/shield`
- Live `$25 SKR` exit quote vs CoinGecko market price: `https://pocketpulse-api.vercel.app/api/v1/exit/quote?mint=SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3&usd=25`

How each endpoint uses CoinGecko API:

1. **Exit cost (`GET /api/v1/exit/quote`)**: before you sign, PocketPulse compares the USDC a Jupiter route pays against what the same tokens are worth at CoinGecko's aggregated market price (`/simple/token_price/solana`, 10 s cache, with 24h change; onchain fallback if unavailable). Up to 2% cost is `fair`, 2% to 5% is `caution`, above 5% is `costly` (red sign button stating the dollar cost), and a 30%+ 24h drop adds "waiting is a risk too". Exits are sized from the wallet's mainnet holding and simulated on mainnet before signing.
2. **Guardrail alerts (`POST /api/v1/alerts/evaluate`)**: live price, 24h change, and top-10 holder concentration from CoinGecko onchain endpoints trigger an edge-triggered Android heads-up notification (on-device background task every 15+ min or manual Evaluate Now) carrying `[Exit to USDC]` and `[Inspect Shield]`.
3. **Token Shield (`GET /api/v1/token/:mint/shield`)**: CoinGecko token info (GT Score, mint/freeze authority, honeypot), holder distribution, top pools, and 24h hourly OHLCV produce a deterministic A to F grade with plain-language red flags (active mint authority plus top-10 holders >= 50% triggers `Insider Supply Control` danger and caps the grade at C). Reachable from the Android Share Sheet (`ACTION_SEND`).
4. **Home widget and Pulse (`GET /api/v1/wallet/:addr/pulse`, `/api/v1/skr/overview`)**: holdings value, 24h change, top mover, and live `$SKR` telemetry (`coingecko-analyst` mode on Vercel). When CoinGecko's onchain wallet PnL endpoint returns cost-basis data for an address and plan tier, Pulse shows `Unrealized PnL` and `Realized PnL`; otherwise it falls back to Solana mainnet RPC plus CoinGecko pricing and labels the figure `24h change`.

Every in-app data screen shows a clickable "Powered by CoinGecko API" link to `https://www.coingecko.com/en/api`, and the 4x2 Home Screen Widget displays "Data by CoinGecko API" (tapping the widget opens the app).

## Field 6: How does your app use Solana (Mobile Wallet Adapter or Seeker Connect)?
Built from the official `expo-kit-wallet` template with standard **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit` and `@solana/kit`), plus verifiable MWA dApp identity via `/.well-known/assetlinks.json`. Tested end to end on the Android Emulator (API 34) with the official Fake Wallet; physical Seeker, Phantom, Solflare, and Seed Vault have not been hardware-tested yet.

1. **Exit to USDC**: the proxy returns Jupiter's unsigned v0 swap transaction for the connected wallet; the app decodes it with `@solana/kit` and signs via MWA `signTransactions`. Quotes older than 30 s are rebuilt before signing. On mainnet (Settings -> Mainnet) PocketPulse broadcasts and polls `getSignatureStatuses`; on devnet (default) the wallet signs the real swap without broadcasting, and the UI states this clearly.
2. **Sign-In With Solana + Seeker Genesis Token**: MWA `signMessages`, Ed25519 verified on the backend (`@noble/curves/ed25519`), followed by a mainnet Token-2022 check (`@solana-mobile/skr-genesis-token` for group `GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te`) unlocking 3 to 10 guardrail alert slots.
3. **Vault transfer + CoinGecko memo (devnet-friendly)**: SOL transfer to your own vault or `.skr` domain plus an on-chain Solana Memo logging the CoinGecko price you acted on (`signAndSendTransactionMessageWithSigners`).
4. **Seeker ecosystem integration**: `.skr` forward and reverse resolution (`@solana-mobile/skr-domain`, verified live on `jup.skr`), live `$SKR` card and widget line, and release-signed APK with `dapp-store/config.yaml`, 512x512 icon, 1200x600 banner, and v1.1.1 screenshots.

## Field 7: Team Members' X Handles
`@ssang105`

## Field 8: Any feedback on building with Coingecko API?
CoinGecko's on-chain and token security endpoints (`gt_score`, `mint_authority`, `freeze_authority`, `holders.distribution_percentage` for Top 10 / 11-20 / 21-40, and `include=top_pools`) fit mobile portfolio guardrails well. Three concrete developer-experience improvements for mobile apps:
1. Supporting `?include=top_pools,info` on a single `/tokens/{address}` call (or batch `/tokens/multi`) would cut proxy fan-out in half and reduce battery and rate-limit pressure for home-screen widgets.
2. Returning `h24_price_change_percentage` directly inside `/tokens/{address}` attributes (currently it requires joining `top_pools`) would simplify alert evaluation and eliminate extra pool lookups.
3. Publishing an explicit rate limit for keyless GeckoTerminal endpoints (we hit HTTP 429 during development) would help apps size cache TTLs and fallbacks deterministically.
