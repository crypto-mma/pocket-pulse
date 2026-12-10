# Demo video script (v1.1.1, emulator cut)

- **Published video (verified accessible without login):** [https://youtu.be/0AdhztKw8IQ](https://youtu.be/0AdhztKw8IQ)
- **Format:** 1920x1080, 30 fps, H.264 + AAC, 2:47. The video has burned-in English captions, ElevenLabs `jd-ko` English narration, and calm background music. Local render artifacts stay untracked in ignored `artifacts/`.
- **Recorded on:** Android Emulator (Pixel 6, API 34) with the official Mobile Wallet Adapter **Fake Wallet** (`com.solana.mobilewalletadapter.fakewallet`), app cluster **devnet**. One continuous `adb screenrecord` take (`artifacts/pocketpulse-demo-raw-take.mp4`, 2:33), trimmed and paced at 1.0x to 1.5x in edit; nothing is staged or mocked in the app.
- **APK in the video:** the installed `com.pocketpulse.solana` 1.1.1 pulled from the emulator has SHA-256 `9c68ee8e8f6fd40cdd78169cecc1eefa970e47f7e3ee663811309aca91eacfce`, identical to `pocketpulse-v1.1.1.apk` on the GitHub release v1.1.1.
- **Nothing is broadcast.** On devnet the wallet signs the real Jupiter mainnet swap and PocketPulse does not send it; the demo wallet holds 0 SKR on mainnet, so the swap could not settle anyway. Every frame of the video carries an `EMULATOR · FAKE WALLET · DEVNET · NOTHING BROADCAST` badge.
- **Manual trigger:** the alert is fired with the in-app **Evaluate Now** button. In normal use the on-device background task checks every 15 min or more.
- **Audio and captions:** ElevenLabs (`jd-ko` voice) narrates the English script over calm background music, with burned-in English captions at 1080p. The Superteam listing (checked 2026-12-10) asks for a video of 3 minutes or less showing the wallet flow on a Seeker, an Android device, or an emulator with the Fake Wallet.

| Time | On screen | Narration / caption |
|---|---|---|
| 0:00 to 0:10 | Your phone tells you the price moved. It doesn't help you get out. | Your phone tells you the price moved, but not how to get out. PocketPulse goes from alert to a wallet-signed exit in three taps. Emulator demo. Nothing is broadcast. |
| 0:10 to 0:23 | Alert fires, one tap, exit already priced | Here is the core moment. A guardrail fires on live CoinGecko data. One tap on Exit to USDC, and the exit is already priced. |
| 0:23 to 0:36 | Live portfolio from CoinGecko API | First, live data. The Pulse tab reads a mainnet wallet through CoinGecko, via a keyless proxy. The APK holds zero API keys. |
| 0:36 to 0:49 | Connect with Mobile Wallet Adapter | Next, connect over the standard Mobile Wallet Adapter. Here it is the official Fake Wallet test app, on devnet. |
| 0:49 to 1:02 | Guardrails checked against live CoinGecko prices | Guardrails are checked against live CoinGecko prices. For the demo we press Evaluate now. Normally a background task checks every fifteen minutes. |
| 1:02 to 1:19 | What does selling cost you, before you sign? | Before signing, PocketPulse compares the Jupiter route with CoinGecko's market price. Twenty five dollars of SKR returns twenty five dollars. That is a fair exit. Above five percent, the button turns red. |
| 1:19 to 1:36 | The wallet signs the real Jupiter swap over MWA | The Fake Wallet signs the real Jupiter swap transaction over Mobile Wallet Adapter. On devnet, PocketPulse signs but does not send it. The mainnet broadcast is not shown here. |
| 1:36 to 1:50 | Wallet says no, nothing is sold | If the wallet declines, the app says so plainly. Nothing was sold. Stale quotes are rebuilt before the wallet is asked. |
| 1:50 to 2:11 | Should you hold it at all? | Token Shield uses CoinGecko onchain data. Top ten holders own over sixty percent of SKR, so it gets a D, with red flags shown. |
| 2:11 to 2:26 | Honest scope of this demo | What is real: live CoinGecko data, a live Jupiter route, and a real wallet signature. What is not shown: a mainnet broadcast. We have not tested a physical Seeker. The APK in this video is the v1.1.1 GitHub release. |
| 2:26 to 2:38 | Alerts are useless if acting on them takes ten minutes | Alerts are useless if acting on them takes ten minutes. PocketPulse keeps the alert, the price check and the signature on the phone. Next: a real device mainnet test, and the dApp Store. |
| 2:38 to 2:47 | github.com/crypto-mma/pocket-pulse | PocketPulse. Code and APK are on GitHub. |
