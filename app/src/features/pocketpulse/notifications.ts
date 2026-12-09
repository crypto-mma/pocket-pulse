import notifee, { AndroidImportance, EventType } from '@notifee/react-native'
import * as BackgroundTask from 'expo-background-task'
import * as TaskManager from 'expo-task-manager'
import { Platform } from 'react-native'
import { evaluateAlertsApi } from './api'
import { loadAlertRules } from './storage'
import type { EvaluatedAlert } from './types'

export const GUARDRAIL_CHANNEL_ID = 'pocketpulse-guardrails'
export const GUARDRAIL_BG_TASK = 'POCKETPULSE_GUARDRAIL_EVAL'

export async function ensureNotificationChannel(): Promise<string> {
  if (Platform.OS !== 'android') return GUARDRAIL_CHANNEL_ID
  await notifee.requestPermission()
  return notifee.createChannel({
    id: GUARDRAIL_CHANNEL_ID,
    name: 'PocketPulse Guardrails',
    description: 'Real-time CoinGecko price, volatility, and whale-drain alerts',
    importance: AndroidImportance.HIGH,
    vibration: true,
  })
}

export async function displayGuardrailNotification(alert: EvaluatedAlert): Promise<string> {
  const channelId = await ensureNotificationChannel()
  return notifee.displayNotification({
    id: `pp-alert-${alert.ruleId}`,
    title: alert.title,
    body: alert.body,
    data: {
      mint: alert.mint,
      symbol: alert.symbol,
      priceUsd: alert.livePriceUsd !== null ? String(alert.livePriceUsd) : '',
      trigger: alert.title,
    },
    android: {
      channelId,
      smallIcon: 'ic_stat_pocketpulse',
      color: '#14F195',
      importance: AndroidImportance.HIGH,
      pressAction: {
        id: 'exit-to-usdc',
        launchActivity: 'default',
      },
      actions: [
        {
          title: 'Exit to USDC',
          pressAction: {
            id: 'exit-to-usdc',
            launchActivity: 'default',
          },
        },
        {
          title: 'Inspect Shield',
          pressAction: {
            id: 'inspect-shield',
            launchActivity: 'default',
          },
        },
      ],
    },
  })
}

export interface NotificationActionTarget {
  route: 'action' | 'shield'
  mint?: string
  symbol?: string
  priceUsd?: string
  trigger?: string
}

export function parseNotificationAction(
  pressActionId: string | undefined,
  data: Record<string, string | object | number> | undefined,
): NotificationActionTarget | null {
  if (!pressActionId) return null
  const mint = typeof data?.mint === 'string' ? data.mint : undefined
  const symbol = typeof data?.symbol === 'string' ? data.symbol : undefined
  const priceUsd = typeof data?.priceUsd === 'string' ? data.priceUsd : undefined
  const trigger = typeof data?.trigger === 'string' ? data.trigger : undefined

  if (pressActionId === 'inspect-shield') {
    return { route: 'shield', mint, symbol }
  }
  if (pressActionId === 'exit-to-usdc' || pressActionId === 'default') {
    return { route: 'action', mint, symbol, priceUsd, trigger }
  }
  return null
}

// Register background Notifee event listener (required by Notifee on Android)
notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type === EventType.ACTION_PRESS && detail.notification?.id) {
    await notifee.cancelNotification(detail.notification.id)
  }
})

// Periodic background guardrail evaluation task
if (!TaskManager.isTaskDefined(GUARDRAIL_BG_TASK)) {
  TaskManager.defineTask(GUARDRAIL_BG_TASK, async () => {
    try {
      const rules = await loadAlertRules()
      const enabled = rules.filter((r) => r.enabled)
      if (enabled.length === 0) {
        return BackgroundTask.BackgroundTaskResult.Success
      }
      const res = await evaluateAlertsApi(enabled)
      if (res.triggered.length > 0) {
        await displayGuardrailNotification(res.triggered[0])
      }
      return BackgroundTask.BackgroundTaskResult.Success
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed
    }
  })
}

export async function registerGuardrailBackgroundTask(): Promise<boolean> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(GUARDRAIL_BG_TASK)
    if (!isRegistered) {
      await BackgroundTask.registerTaskAsync(GUARDRAIL_BG_TASK, {
        minimumInterval: 15,
      })
    }
    return true
  } catch {
    return false
  }
}

export async function unregisterGuardrailBackgroundTask(): Promise<void> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(GUARDRAIL_BG_TASK)
    if (isRegistered) {
      await BackgroundTask.unregisterTaskAsync(GUARDRAIL_BG_TASK)
    }
  } catch {
    // ignore
  }
}
