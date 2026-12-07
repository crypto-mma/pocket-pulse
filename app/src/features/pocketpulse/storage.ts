import AsyncStorage from '@react-native-async-storage/async-storage'
import { DEFAULT_PROXY_BASE_URL, MAINNET_PRESET_WALLETS, SKR_MINT, SOL_MINT } from './config'
import type {
  AlertRule,
  TokenShieldResponse,
  VerifySgtResponse,
  WalletPulseResponse,
  WidgetSnapshot,
} from './types'

const KEYS = {
  PROXY_URL: 'pocketpulse:proxy_url',
  ALERT_RULES: 'pocketpulse:alert_rules_v1',
  SGT_STATUS: 'pocketpulse:sgt_status_v1',
  WIDGET_SNAPSHOT: 'pocketpulse:widget_snapshot_v1',
  LENS_ADDRESS: 'pocketpulse:lens_address_v1',
  PULSE_CACHE_PREFIX: 'pocketpulse:pulse_cache:',
  SHIELD_CACHE_PREFIX: 'pocketpulse:shield_cache:',
} as const

export const DEFAULT_ALERT_RULES: AlertRule[] = [
  {
    id: 'rule-skr-profit',
    mint: SKR_MINT,
    symbol: 'SKR',
    type: 'price_above',
    threshold: 0.005,
    enabled: true,
  },
  {
    id: 'rule-sol-vol',
    mint: SOL_MINT,
    symbol: 'SOL',
    type: 'change_24h_abs',
    threshold: 3,
    enabled: true,
  },
]

export async function getProxyBaseUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(KEYS.PROXY_URL)
    return saved?.trim() || DEFAULT_PROXY_BASE_URL
  } catch {
    return DEFAULT_PROXY_BASE_URL
  }
}

export async function setProxyBaseUrl(url: string): Promise<void> {
  const cleaned = url.trim().replace(/\/+$/, '')
  if (!cleaned) {
    await AsyncStorage.removeItem(KEYS.PROXY_URL)
    return
  }
  await AsyncStorage.setItem(KEYS.PROXY_URL, cleaned)
}

export async function loadAlertRules(): Promise<AlertRule[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.ALERT_RULES)
    if (!raw) return DEFAULT_ALERT_RULES
    const parsed = JSON.parse(raw) as AlertRule[]
    return Array.isArray(parsed) ? parsed : DEFAULT_ALERT_RULES
  } catch {
    return DEFAULT_ALERT_RULES
  }
}

export async function saveAlertRules(rules: AlertRule[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.ALERT_RULES, JSON.stringify(rules))
}

export async function loadSgtStatus(): Promise<VerifySgtResponse | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SGT_STATUS)
    return raw ? (JSON.parse(raw) as VerifySgtResponse) : null
  } catch {
    return null
  }
}

export async function saveSgtStatus(status: VerifySgtResponse | null): Promise<void> {
  if (!status) {
    await AsyncStorage.removeItem(KEYS.SGT_STATUS)
    return
  }
  await AsyncStorage.setItem(KEYS.SGT_STATUS, JSON.stringify(status))
}

export async function loadLensAddress(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(KEYS.LENS_ADDRESS)
    return saved?.trim() || MAINNET_PRESET_WALLETS[0].address
  } catch {
    return MAINNET_PRESET_WALLETS[0].address
  }
}

export async function saveLensAddress(addr: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.LENS_ADDRESS, addr.trim())
}

export async function saveWidgetSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  await AsyncStorage.setItem(KEYS.WIDGET_SNAPSHOT, JSON.stringify(snapshot))
}

export async function loadWidgetSnapshot(): Promise<WidgetSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.WIDGET_SNAPSHOT)
    return raw ? (JSON.parse(raw) as WidgetSnapshot) : null
  } catch {
    return null
  }
}

export async function cacheWalletPulse(addr: string, data: WalletPulseResponse): Promise<void> {
  try {
    await AsyncStorage.setItem(`${KEYS.PULSE_CACHE_PREFIX}${addr}`, JSON.stringify(data))
  } catch {
    // ignore cache write failure
  }
}

export async function loadCachedWalletPulse(addr: string): Promise<WalletPulseResponse | null> {
  try {
    const raw = await AsyncStorage.getItem(`${KEYS.PULSE_CACHE_PREFIX}${addr}`)
    return raw ? (JSON.parse(raw) as WalletPulseResponse) : null
  } catch {
    return null
  }
}

export async function cacheTokenShield(mint: string, data: TokenShieldResponse): Promise<void> {
  try {
    await AsyncStorage.setItem(`${KEYS.SHIELD_CACHE_PREFIX}${mint}`, JSON.stringify(data))
  } catch {
    // ignore cache write failure
  }
}

export async function loadCachedTokenShield(mint: string): Promise<TokenShieldResponse | null> {
  try {
    const raw = await AsyncStorage.getItem(`${KEYS.SHIELD_CACHE_PREFIX}${mint}`)
    return raw ? (JSON.parse(raw) as TokenShieldResponse) : null
  } catch {
    return null
  }
}
