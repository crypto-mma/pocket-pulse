# PocketPulse app (Android)

Expo React Native app for Solana Seeker / Android. Started from the Solana Mobile `expo-kit-wallet` template; product code lives in `src/features/pocketpulse/` and `src/app/`.

See the [root README](../README.md) for features, the Exit to USDC flow and the signed release APK.

```bash
npm install
npx expo prebuild -p android
npx expo run:android            # dev build on a device/emulator with a MWA wallet
```

The app talks only to the PocketPulse proxy (`https://pocketpulse-api.vercel.app`); no CoinGecko key ships in the APK.
