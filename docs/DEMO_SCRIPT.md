# Demo video script (v1.1.0, emulator cut)

- **File (not in git, `artifacts/` is ignored):** `artifacts/pocketpulse-demo-emulator-1080p.mp4` — 1920×1080, 30 fps, H.264 + AAC, 2:47. English captions are burned in; sidecar `artifacts/pocketpulse-demo-emulator-1080p.en.srt`.
- **Recorded on:** Android Emulator (Pixel 6, API 34) with the official Mobile Wallet Adapter **Fake Wallet** (`com.solana.mobilewalletadapter.fakewallet`), app cluster **devnet**. One continuous `adb screenrecord` take (`artifacts/pocketpulse-demo-raw-take.mp4`, 2:59), cut and sped up 1.0–2.2× in edit; nothing staged or mocked in the app.
- **APK in the video:** the installed `com.pocketpulse.solana` 1.1.0 pulled from the emulator has SHA-256 `157ee149cae5212468360acae56b1f0c4862e2468c22485e15883f9821bdf015`, identical to `pocketpulse-v1.1.0.apk` on the GitHub release v1.1.0.
- **Nothing is broadcast.** On devnet the wallet signs the real Jupiter mainnet swap and PocketPulse does not send it; the demo wallet holds 0 SKR on mainnet, so the swap could not settle anyway. Every frame of the video carries an `EMULATOR · FAKE WALLET · DEVNET · NOTHING BROADCAST` badge.
- **Manual trigger:** the alert is fired with the in-app **Evaluate Now** button. In normal use the on-device background task checks every 15 min or more.
- **Voice:** narration is synthetic (macOS `say`, voice Samantha). The Superteam listing (checked 2026-12-10) sets no rule on narration or AI voices; it asks for a ≤3 min video showing the wallet flow on a Seeker, an Android device or an emulator with the Fake Wallet. The voice column below is the script if JD prefers to record their own voice.

| Time | On screen | Narration / caption |
|---|---|---|
| 0:00–0:10 | Your phone tells you the price moved. It doesn't help you get out. | Your phone tells you the price moved, but not how to get out. PocketPulse goes from alert to a wallet-signed exit in three taps. Emulator demo. Nothing is broadcast. |
| 0:10–0:23 | Alert fires → one tap → exit already priced | Here is the core moment. A guardrail fires on live CoinGecko data. One tap on Exit to USDC, and the exit is already priced. |
| 0:23–0:36 | Live portfolio from CoinGecko API | First, live data. The Pulse tab reads a mainnet wallet through CoinGecko, via a keyless proxy. The APK holds zero API keys. |
| 0:36–0:49 | Connect with Mobile Wallet Adapter | Next, connect over the standard Mobile Wallet Adapter. Here it is the official Fake Wallet test app, on devnet. |
| 0:49–1:03 | Guardrails checked against live CoinGecko prices | Guardrails are checked against live CoinGecko prices. For the demo we press Evaluate now. Normally a background task checks every fifteen minutes. |
| 1:03–1:21 | What does selling cost you, before you sign? | Before signing, PocketPulse compares the Jupiter route with CoinGecko's market price. Twenty five dollars of SKR returns twenty five dollars and two cents. That is a fair exit. Above five percent, the button turns red. |
| 1:21–1:38 | The wallet signs the real Jupiter swap over MWA | The Fake Wallet signs the real Jupiter swap transaction over Mobile Wallet Adapter. On devnet, PocketPulse signs but does not send it. The mainnet broadcast is not shown here. |
| 1:38–1:53 | Wallet says no → nothing is sold | If the wallet declines, the app says so plainly. Nothing was sold. Stale quotes are rebuilt before the wallet is asked. |
| 1:53–2:14 | Should you hold it at all? | Token Shield uses CoinGecko onchain data. Top ten holders own over sixty percent of SKR, so it gets a D, with red flags shown. |
| 2:14–2:29 | Honest scope of this demo | What is real: live CoinGecko data, a live Jupiter route, and a real wallet signature. What is not shown: a mainnet broadcast. We have not tested a physical Seeker. The APK in this video is the v1.1.0 GitHub release. |
| 2:29–2:41 | Alerts are useless if acting on them takes ten minutes | Alerts are useless if acting on them takes ten minutes. PocketPulse keeps the alert, the price check and the signature on the phone. Next: a real device mainnet test, and the dApp Store. |
| 2:41–2:47 | github.com/f-lab-jd/pocket-pulse | PocketPulse. Code and APK are on GitHub. |
