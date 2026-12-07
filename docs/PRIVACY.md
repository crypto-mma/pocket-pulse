# PocketPulse Privacy Policy

Last updated: 2026-12-07

PocketPulse is a non-custodial Solana Mobile application.

- **No Private Keys Collected**: Wallet connections, SIWS message signatures, and transactions are executed solely through the Android Mobile Wallet Adapter (MWA) inside the user's chosen wallet app (Seed Vault, Phantom, Solflare, or Fake Wallet). PocketPulse never accesses seed phrases or private keys.
- **Stateless Market Data Proxy**: Market prices, token security metrics, and wallet portfolio lookups are proxied through a stateless HTTPS backend that caches public/CoinGecko API responses for 15–60 seconds and does not permanently store user wallet addresses or alert rules.
- **Local Device Storage**: Guardrail alert rules, cached offline snapshots, and widget display data are stored locally on the user's Android device via AsyncStorage/MMKV.
- **Third-Party Data**: Live token and market data is provided by CoinGecko API (`https://www.coingecko.com/en/api`) and Solana RPC nodes.
