# PocketPulse — Superteam Earn Submission Draft (8 Official Fields)

Track: **Long Tail: Seeker Mobile Apps with Coingecko Data** (`long-tail-seeker-mobile-apps-with-coingecko-data`)
Deadline: **2026-12-16 08:59:59 KST** (`2026-12-15T23:59:59.000Z`)
Account Policy: `HUMAN_ONLY` — JD must submit directly via JD's human Superteam Earn account (do NOT submit to Consumer Apps track).

---

## Field 1: Public GitHub Repository
`https://github.com/f-lab-jd/pocket-pulse`

## Field 2: Link to Installable APK
`https://github.com/f-lab-jd/pocket-pulse/releases/download/v1.1.0/pocketpulse-v1.1.0.apk`
*(Signed release APK, `CN=PocketPulse, OU=SolanaMobile`, 0 API keys in the bundle. SHA-256 is listed in the release notes.)*

## Field 3: Demo Video (<= 3 minutes showing real wallet flow)
`<JD: paste the YouTube (unlisted) or Loom link here>`
*(Video to upload: `artifacts/pocketpulse-demo-emulator-1080p.mp4` — 2:47, 1920×1080, English captions burned in (+ `.en.srt`), synthetic narration (the listing sets no voice rule). One take on the Android Emulator + Fake Wallet, devnet, nothing broadcast, badge on every frame: live CoinGecko Pulse → MWA connect → guardrail alert → [Exit to USDC] → fair exit −0.06% → Fake Wallet signs the real Jupiter swap (not sent) → decline → "nothing was sold" → Shield SKR D. Script and scope: `docs/DEMO_SCRIPT.md`. Decision 2026-12-10: submit the emulator video; no real-device mainnet sale. JD: upload unlisted (YouTube/Loom), paste the link here and in README "Demo video".)*

## Field 4: Project Name and One-Line Pitch
**PocketPulse** — Your Solana bags on your Android home screen, and when an alert fires, one tap to exit to USDC at a price CoinGecko says is fair, signed with Mobile Wallet Adapter.

## Field 5: What role does Coingecko API play in your project?
CoinGecko decides when you act and whether the trade is fair. All calls go through our proxy (`https://pocketpulse-api.vercel.app`), so no key ships in the APK.

1. **Exit cost (`GET /api/v1/exit/quote`)**: before you sign, PocketPulse shows what selling costs you: the USDC the Jupiter route pays vs what the same tokens are worth at CoinGecko's aggregated market price (`/simple/token_price`, fetched fresh, with 24h change). Up to 2% is a fair exit, 2–5% is flagged, above 5% the sign button turns red and states the dollar cost; a 30%+ 24h drop adds "waiting is a risk too". Exits are sized from the wallet's real mainnet holding and simulated on mainnet before signing.
2. **Alerts (`POST /api/v1/alerts/evaluate`)**: price, 24h change and top-10 holder concentration from CoinGecko onchain data trigger an Android notification (on-device background check, once per crossing) that carries the [Exit to USDC] button.
3. **Token Shield (`GET /api/v1/token/:mint/shield`)**: token info (GT Score, mint/freeze authority, honeypot), holder distribution, top pools and 24h OHLCV become an A–F grade with plain-language red flags (e.g. live mint authority plus top-10 holders above 50% = "insider supply control"). Reachable from the Android Share Sheet.
4. **Home widget and Pulse (`GET /api/v1/wallet/:addr/pulse`, `/api/v1/skr/overview`)**: holdings value, 24h change, top mover and SKR price. With the Analyst key the card uses CoinGecko wallet PnL; without it, it shows the 24h change and says so.

"Data by CoinGecko API" with a link to coingecko.com/en/api is shown on every data screen and on the widget.

## Field 6: How does your app use Solana (Mobile Wallet Adapter or Seeker Connect)?
Built from the official `expo-kit-wallet` template with standard **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit` + `@solana/kit`). Tested end to end on the Android Emulator with the Fake Wallet.

1. **Exit to USDC**: the proxy returns Jupiter's unsigned v0 swap transaction for the connected wallet; the app decodes it and the wallet signs it via MWA `signTransactions`. On mainnet the app broadcasts it and links Solscan; on devnet the wallet signs the real route but nothing is sent, and the UI says so.
2. **Sign-In With Solana + Seeker Genesis Token**: MWA `signMessages`, Ed25519 verified on the server, then a mainnet Token-2022 check for the SGT group (`GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te`). SGT holders get 10 alert slots instead of 3.
3. **Vault transfer + CoinGecko memo (devnet)**: SOL transfer to your own cold wallet or a `.skr` name plus a Memo-program record of the CoinGecko price you acted on, signed and sent with `signAndSendTransactionMessageWithSigners`.
4. **Seeker extras**: `.skr` forward/reverse resolution (`@solana-mobile/skr-domain`), live SKR card and widget line, dApp Store `config.yaml` with icon, banner and screenshots.

## Field 7: Team Members' X Handles
`@ssang105`

## Field 8: Any feedback on building with Coingecko API?
Building PocketPulse with CoinGecko's on-chain & token security endpoints was a great fit for mobile portfolio guardrails — especially having `gt_score`, `mint_authority`, `freeze_authority`, `holders.distribution_percentage` (Top 10 / 11–20 / 21–40), and `include=top_pools` available in clean JSON responses. Three developer-experience improvements that would make mobile apps even faster:
1. Supporting `?include=top_pools,info` on a single `/tokens/{address}` call (or batch `/tokens/multi`) would cut mobile proxy fan-out in half and make home-screen widget background refreshes even lighter on battery and rate limits.
2. Returning `h24_price_change_percentage` directly inside `/tokens/{address}` attributes (currently it requires joining `top_pools`) would simplify price-alert evaluation and reduce extra pool lookups.
3. A documented, explicit rate limit for the keyless GeckoTerminal endpoints (we hit HTTP 429 during development) would help apps design honest fallbacks instead of guessing.
