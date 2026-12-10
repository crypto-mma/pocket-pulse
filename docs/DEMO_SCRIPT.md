# Demo video script (v1.1.1, emulator cut)

- **File (not in git, `artifacts/` is ignored):** `artifacts/pocketpulse-demo-emulator-1080p.mp4` — 1920×1080, 30 fps, H.264 + AAC, 2:45. English captions are burned in; sidecar `artifacts/pocketpulse-demo-emulator-1080p.en.srt`.
- **Recorded on:** Android Emulator (Pixel 6, API 34) with the official Mobile Wallet Adapter **Fake Wallet** (`com.solana.mobilewalletadapter.fakewallet`), app cluster **devnet**. One continuous `adb screenrecord` take (`artifacts/pocketpulse-demo-raw-take.mp4`, 2:33), cut and sped up 1.0–1.5× in edit; nothing staged or mocked in the app.
- **APK in the video:** the installed `com.pocketpulse.solana` 1.1.1 pulled from the emulator has SHA-256 `9c68ee8e8f6fd40cdd78169cecc1eefa970e47f7e3ee663811309aca91eacfce`, identical to `pocketpulse-v1.1.1.apk` on the GitHub release v1.1.1.
- **Nothing is broadcast.** On devnet the wallet signs the real Jupiter mainnet swap and PocketPulse does not send it; the demo wallet holds 0 SKR on mainnet, so the swap could not settle anyway. Every frame of the video carries an `EMULATOR · FAKE WALLET · DEVNET · NOTHING BROADCAST` badge.
- **Manual trigger:** the alert is fired with the in-app **Evaluate Now** button. In normal use the on-device background task checks every 15 min or more.
- **Voice:** narration is synthetic (macOS `say`, voice Samantha). The Superteam listing (checked 2026-12-10) sets no rule on narration or AI voices; it asks for a ≤3 min video showing the wallet flow on a Seeker, an Android device or an emulator with the Fake Wallet. The voice column below is the script if JD prefers to record their own voice.

| Time | On screen | Narration / caption |
|---|---|---|
| 0:00–0:10 | Your phone tells you the price moved. It doesn't help you get out. | Your phone tells you the price moved, but not how to get out. PocketPulse goes from alert to a wallet-signed exit in three taps. Emulator demo. Nothing is broadcast. |
| 0:10–0:23 | Alert fires → one tap → exit already priced | Here is the core moment. A guardrail fires on live CoinGecko data. One tap on Exit to USDC, and the exit is already priced. |
| 0:23–0:36 | Live portfolio from CoinGecko API | First, live data. The Pulse tab reads a mainnet wallet through CoinGecko, via a keyless proxy. The APK holds zero API keys. |
| 0:36–0:49 | Connect with Mobile Wallet Adapter | Next, connect over the standard Mobile Wallet Adapter. Here it is the official Fake Wallet test app, on devnet. |
| 0:49–1:02 | Guardrails checked against live CoinGecko prices | Guardrails are checked against live CoinGecko prices. For the demo we press Evaluate now. Normally a background task checks every fifteen minutes. |
| 1:02–1:19 | What does selling cost you, before you sign? | Before signing, PocketPulse compares the Jupiter route with CoinGecko's market price. Twenty five dollars of SKR returns twenty five dollars. That is a fair exit. Above five percent, the button turns red. |
| 1:19–1:36 | The wallet signs the real Jupiter swap over MWA | The Fake Wallet signs the real Jupiter swap transaction over Mobile Wallet Adapter. On devnet, PocketPulse signs but does not send it. The mainnet broadcast is not shown here. |
| 1:36–1:50 | Wallet says no → nothing is sold | If the wallet declines, the app says so plainly. Nothing was sold. Stale quotes are rebuilt before the wallet is asked. |
| 1:50–2:11 | Should you hold it at all? | Token Shield uses CoinGecko onchain data. Top ten holders own over sixty percent of SKR, so it gets a D, with red flags shown. |
| 2:11–2:26 | Honest scope of this demo | What is real: live CoinGecko data, a live Jupiter route, and a real wallet signature. What is not shown: a mainnet broadcast. We have not tested a physical Seeker. The APK in this video is the v1.1.1 GitHub release. |
| 2:26–2:38 | Alerts are useless if acting on them takes ten minutes | Alerts are useless if acting on them takes ten minutes. PocketPulse keeps the alert, the price check and the signature on the phone. Next: a real device mainnet test, and the dApp Store. |
| 2:38–2:44 | github.com/f-lab-jd/pocket-pulse | PocketPulse. Code and APK are on GitHub. |
