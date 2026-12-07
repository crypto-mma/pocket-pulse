import '../global.css'

import Ionicons from '@expo/vector-icons/Ionicons'
import notifee, { EventType } from '@notifee/react-native'
import { useRouter } from 'expo-router'
import { Tabs } from 'expo-router/js-tabs'
import { useEffect } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppProviders } from '@/features/core/data-access/app-providers'
import {
  ensureNotificationChannel,
  parseNotificationAction,
} from '@/features/pocketpulse/notifications'

export default function Layout() {
  return (
    <AppProviders>
      <AppTabs />
    </AppProviders>
  )
}

function AppTabs() {
  const router = useRouter()
  const insets = useSafeAreaInsets()

  useEffect(() => {
    void ensureNotificationChannel()

    const handleTarget = (
      pressActionId: string | undefined,
      data: Record<string, string | object | number> | undefined,
    ) => {
      const target = parseNotificationAction(pressActionId, data)
      if (!target) return
      if (target.route === 'shield') {
        router.push({
          pathname: '/shield',
          params: { mint: target.mint ?? '' },
        })
      } else {
        router.push({
          pathname: '/action',
          params: {
            mint: target.mint ?? '',
            symbol: target.symbol ?? 'SKR',
            priceUsd: target.priceUsd ?? '',
            trigger: target.trigger ?? 'Guardrail Alert',
          },
        })
      }
    }

    // Handle notification action when app was launched from notification
    void notifee.getInitialNotification().then((initial) => {
      if (initial) {
        handleTarget(initial.pressAction?.id, initial.notification.data)
      }
    })

    // Handle notification action while app is foregrounded
    const unsubscribe = notifee.onForegroundEvent(({ type, detail }) => {
      if (type === EventType.ACTION_PRESS || type === EventType.PRESS) {
        handleTarget(detail.pressAction?.id, detail.notification?.data)
      }
    })

    return () => {
      unsubscribe()
    }
  }, [router])

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: '#070B14' },
        tabBarActiveTintColor: '#14F195',
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: '#64748B',
        tabBarStyle: {
          backgroundColor: '#0B1220',
          borderTopColor: '#1E293B',
          height: 58 + Math.max(10, insets.bottom),
          paddingBottom: Math.max(10, insets.bottom),
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Pulse',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              color={color as string}
              name={focused ? 'pulse' : 'pulse-outline'}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="shield"
        options={{
          title: 'Shield',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              color={color as string}
              name={focused ? 'shield-checkmark' : 'shield-checkmark-outline'}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerts',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              color={color as string}
              name={focused ? 'notifications' : 'notifications-outline'}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="action"
        options={{
          title: 'Action',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons
              color={color as string}
              name={focused ? 'flash' : 'flash-outline'}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarItemStyle: { display: 'none' },
          title: 'Settings',
        }}
      />
      <Tabs.Screen
        name="pulse"
        options={{
          tabBarItemStyle: { display: 'none' },
          title: 'Pulse',
        }}
      />
      <Tabs.Screen
        name="+not-found"
        options={{
          tabBarItemStyle: { display: 'none' },
          title: 'PocketPulse',
        }}
      />
    </Tabs>
  )
}
