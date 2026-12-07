import { createApp } from './app.js'
import type { BackendEnv } from './types.js'

let cachedApp: ReturnType<typeof createApp> | null = null
let currentEnv: BackendEnv = {}

export default {
  fetch(request: Request, env: BackendEnv): Response | Promise<Response> {
    currentEnv = env
    if (!cachedApp) {
      cachedApp = createApp(() => currentEnv)
    }
    return cachedApp.fetch(request)
  },
}
