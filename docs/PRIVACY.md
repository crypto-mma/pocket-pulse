# PocketPulse Privacy Policy

Last updated: 2026-12-10

PocketPulse is a non-custodial Solana Mobile application.

- **No Private Keys Collected**: Wallet connections, SIWS message signatures, and transactions execute through the Android Mobile Wallet Adapter (MWA) inside the user's chosen MWA-compatible wallet app (tested with the official Fake Wallet on Android Emulator). PocketPulse never accesses seed phrases or private keys.
- **Stateless Market Data Proxy**: Market prices, token security metrics, and wallet portfolio lookups route through a stateless HTTPS backend (`https://pocketpulse-api.vercel.app`) that caches CoinGecko and RPC responses briefly in memory (10 seconds to 5 minutes; exit swap quotes are not cached) and does not permanently store user wallet addresses or alert rules.
- **Local Device Storage**: Guardrail alert rules, cached offline snapshots, and widget display data are stored locally on the user's Android device via AsyncStorage and MMKV.
- **Third-Party Data**: Live token and market data is provided by CoinGecko API (`https://www.coingecko.com/en/api`), Jupiter swap routing, and Solana RPC nodes.
