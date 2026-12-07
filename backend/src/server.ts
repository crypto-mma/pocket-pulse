import { serve } from '@hono/node-server'
import { createApp } from './app.js'

const port = Number(process.env.PORT ?? '8787')
const app = createApp(() => ({
  COINGECKO_API_KEY: process.env.COINGECKO_API_KEY,
  SOLANA_MAINNET_RPC_URL: process.env.SOLANA_MAINNET_RPC_URL,
  PORT: process.env.PORT,
}))

serve(
  {
    fetch: app.fetch,
    port,
    hostname: '0.0.0.0',
  },
  (info) => {
    console.log(
      `[PocketPulse Proxy] listening on http://0.0.0.0:${info.port} (mode: ${
        process.env.COINGECKO_API_KEY ? 'coingecko-analyst' : 'coingecko-public-fallback'
      })`,
    )
  },
)
