import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as TaskManager from 'expo-task-manager'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { evaluateAlertsApi } from '@/features/pocketpulse/api'
import { FEATURED_SHIELD_TOKENS, SKR_MINT, formatUsd } from '@/features/pocketpulse/config'
import {
  GUARDRAIL_BG_TASK,
  displayGuardrailNotification,
  ensureNotificationChannel,
  registerGuardrailBackgroundTask,
  unregisterGuardrailBackgroundTask,
} from '@/features/pocketpulse/notifications'
import {
  loadAlertRules,
  loadSgtStatus,
  saveAlertRules,
} from '@/features/pocketpulse/storage'
import type { AlertRule, AlertRuleType, EvaluatedAlert } from '@/features/pocketpulse/types'
import { CoinGeckoAttribution } from '@/features/pocketpulse/ui/coingecko-attribution'
import { formatError } from '@/features/wallet/util/format-error'

const RULE_LABELS: Record<AlertRuleType, string> = {
  price_above: 'Price >= ($)',
  price_below: 'Price <= ($)',
  change_24h_abs: '24h Move >= (%)',
  top10_holder_pct: 'Top 10 Whales >= (%)',
}

export default function AlertsScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ mint?: string; symbol?: string; priceUsd?: string }>()

  const [rules, setRules] = useState<AlertRule[]>([])
  const [slotLimit, setSlotLimit] = useState<number>(3)
  const [selectedMint, setSelectedMint] = useState<string>(SKR_MINT)
  const [selectedSymbol, setSelectedSymbol] = useState<string>('SKR')
  const [ruleType, setRuleType] = useState<AlertRuleType>('price_above')
  const [thresholdText, setThresholdText] = useState<string>('0.005')
  const [bgEnabled, setBgEnabled] = useState<boolean>(true)
  const [evaluating, setEvaluating] = useState<boolean>(false)
  const [evalResults, setEvalResults] = useState<EvaluatedAlert[]>([])
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    void loadAlertRules().then((loaded) => setRules(loaded))
    void loadSgtStatus().then((st) => {
      if (st?.guardrailSlotLimit) setSlotLimit(st.guardrailSlotLimit)
    })
    void ensureNotificationChannel()
    void TaskManager.isTaskRegisteredAsync(GUARDRAIL_BG_TASK)
      .then(async (registered) => {
        if (!registered) {
          const ok = await registerGuardrailBackgroundTask()
          setBgEnabled(ok)
        } else {
          setBgEnabled(true)
        }
      })
      .catch(() => {
        setBgEnabled(false)
      })
  }, [])

  useEffect(() => {
    if (params.mint && params.mint.length >= 32) {
      setSelectedMint(params.mint)
      setSelectedSymbol(params.symbol || 'TOKEN')
      if (params.priceUsd) {
        const p = Number(params.priceUsd)
        if (Number.isFinite(p) && p > 0) {
          setThresholdText((p * 0.9).toFixed(p < 0.1 ? 5 : 2))
        }
      }
    }
  }, [params.mint, params.symbol, params.priceUsd])

  const persistRules = useCallback(async (next: AlertRule[]) => {
    setRules(next)
    await saveAlertRules(next)
  }, [])

  const handleAddRule = async () => {
    if (rules.length >= slotLimit) {
      setFeedback({
        kind: 'err',
        text: `Guardrail slot limit (${slotLimit}) reached. Verify a Seeker Genesis Token (SGT) in Action tab to unlock 10 slots.`,
      })
      return
    }
    const threshold = Number(thresholdText)
    if (!Number.isFinite(threshold) || threshold <= 0) {
      setFeedback({ kind: 'err', text: 'Enter a valid positive threshold number.' })
      return
    }
    const newRule: AlertRule = {
      id: `rule-${Date.now()}`,
      mint: selectedMint,
      symbol: selectedSymbol,
      type: ruleType,
      threshold,
      enabled: true,
    }
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    await persistRules([newRule, ...rules])
    setFeedback({
      kind: 'ok',
      text: `Guardrail added for $${selectedSymbol} (${RULE_LABELS[ruleType]} ${threshold}).`,
    })
  }

  const handleToggleRule = async (id: string) => {
    const next = rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    await persistRules(next)
  }

  const handleDeleteRule = async (id: string) => {
    const next = rules.filter((r) => r.id !== id)
    await persistRules(next)
  }

  const handleToggleBg = async (val: boolean) => {
    setBgEnabled(val)
    if (val) {
      await registerGuardrailBackgroundTask()
    } else {
      await unregisterGuardrailBackgroundTask()
    }
  }

  const handleEvaluateNow = async () => {
    setEvaluating(true)
    setFeedback(null)
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
      const res = await evaluateAlertsApi(rules)
      setEvalResults(res.results)

      if (res.triggered.length > 0) {
        await displayGuardrailNotification(res.triggered[0])
        setFeedback({
          kind: 'ok',
          text: `${res.triggered.length} guardrail(s) breached on live CoinGecko data! Android notification sent with [Profit-Lock via MWA] button — pull down notification shade.`,
        })
      } else {
        setFeedback({
          kind: 'ok',
          text: `Evaluated ${res.results.length} rule(s) against live CoinGecko prices — no thresholds breached right now. Lower a threshold to trigger an instant notification.`,
        })
      }
    } catch (err) {
      setFeedback({ kind: 'err', text: formatError(err) })
    } finally {
      setEvaluating(false)
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#070B14' }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {/* Header */}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 14,
          }}
        >
          <View>
            <Text style={{ color: '#F8FAFC', fontSize: 22, fontWeight: '800' }}>
              Pocket Guardrails
            </Text>
            <Text style={{ color: '#64748B', fontSize: 12, marginTop: 2 }}>
              Notifee Action Alerts · 1-Tap [Profit-Lock via MWA]
            </Text>
          </View>
          <View
            style={{
              backgroundColor: '#162235',
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderWidth: 1,
              borderColor: '#334155',
            }}
          >
            <Text style={{ color: '#14F195', fontSize: 11, fontWeight: '800' }}>
              {rules.length} / {slotLimit} SLOTS
            </Text>
          </View>
        </View>

        <CoinGeckoAttribution compact />

        {/* Primary Evaluate & Fire System Notification Button */}
        <Pressable
          onPress={handleEvaluateNow}
          disabled={evaluating}
          style={{
            backgroundColor: '#14F195',
            borderRadius: 14,
            paddingVertical: 14,
            paddingHorizontal: 16,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            marginBottom: 14,
          }}
        >
          {evaluating ? (
            <ActivityIndicator size="small" color="#04120B" />
          ) : (
            <Ionicons name="notifications-circle" size={20} color="#04120B" />
          )}
          <Text style={{ color: '#04120B', fontSize: 14, fontWeight: '800' }}>
            {evaluating ? 'Evaluating Live CoinGecko Prices…' : 'Evaluate Now & Trigger Android Alert'}
          </Text>
        </Pressable>

        {feedback && (
          <View
            style={{
              backgroundColor: feedback.kind === 'ok' ? '#0B2E23' : '#35121B',
              borderColor: feedback.kind === 'ok' ? '#10B981' : '#F43F5E',
              borderWidth: 1,
              borderRadius: 12,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <Text style={{ color: '#F1F5F9', fontSize: 12 }}>{feedback.text}</Text>
          </View>
        )}

        {/* Latest Evaluation Results */}
        {evalResults.length > 0 && (
          <View
            style={{
              backgroundColor: '#0E1729',
              borderRadius: 16,
              borderWidth: 1,
              borderColor: '#1E3A34',
              padding: 14,
              marginBottom: 14,
              gap: 10,
            }}
          >
            <Text style={{ color: '#94A3B8', fontSize: 11, fontWeight: '700' }}>
              LIVE COINGECKO EVALUATION RESULTS
            </Text>
            {evalResults.map((res) => (
              <View
                key={res.ruleId}
                style={{
                  backgroundColor: res.triggered ? '#112E24' : '#0B1220',
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: res.triggered ? '#14F195' : '#1E293B',
                  padding: 12,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: '#F8FAFC', fontSize: 13, fontWeight: '800', flex: 1 }}>
                    {res.title}
                  </Text>
                  <Text
                    style={{
                      color: res.triggered ? '#14F195' : '#64748B',
                      fontSize: 11,
                      fontWeight: '800',
                    }}
                  >
                    {res.triggered ? 'TRIGGERED' : 'SAFE'}
                  </Text>
                </View>
                <Text style={{ color: '#94A3B8', fontSize: 11, marginTop: 4 }}>
                  Live Price: {formatUsd(res.livePriceUsd)} · {res.body}
                </Text>
                {res.triggered && (
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/action',
                        params: {
                          mint: res.mint,
                          symbol: res.symbol,
                          priceUsd: res.livePriceUsd ? String(res.livePriceUsd) : '',
                          trigger: res.title,
                        },
                      })
                    }
                    style={{
                      marginTop: 8,
                      alignSelf: 'flex-start',
                      backgroundColor: '#14F195',
                      borderRadius: 8,
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                    }}
                  >
                    <Text style={{ color: '#04120B', fontSize: 11, fontWeight: '800' }}>
                      Profit-Lock via MWA →
                    </Text>
                  </Pressable>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Active Guardrail Rules */}
        <Text
          style={{
            color: '#94A3B8',
            fontSize: 12,
            fontWeight: '700',
            letterSpacing: 0.6,
            marginBottom: 8,
          }}
        >
          CONFIGURED RULES
        </Text>
        <View style={{ gap: 10, marginBottom: 16 }}>
          {rules.map((rule) => (
            <View
              key={rule.id}
              style={{
                backgroundColor: '#0D1524',
                borderRadius: 14,
                borderWidth: 1,
                borderColor: '#1E293B',
                padding: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#F8FAFC', fontSize: 14, fontWeight: '800' }}>
                  ${rule.symbol}{' '}
                  <Text style={{ color: '#94A3B8', fontSize: 12, fontWeight: '500' }}>
                    {RULE_LABELS[rule.type]}
                  </Text>
                </Text>
                <Text style={{ color: '#14F195', fontSize: 13, fontWeight: '700', marginTop: 2 }}>
                  Threshold: {rule.threshold}
                </Text>
              </View>
              <Switch
                value={rule.enabled}
                onValueChange={() => void handleToggleRule(rule.id)}
                trackColor={{ false: '#334155', true: '#10B981' }}
                thumbColor="#F8FAFC"
              />
              <Pressable onPress={() => void handleDeleteRule(rule.id)} style={{ padding: 6 }}>
                <Ionicons name="trash-outline" size={18} color="#94A3B8" />
              </Pressable>
            </View>
          ))}
        </View>

        {/* Add New Rule Form */}
        <View
          style={{
            backgroundColor: '#0D1524',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#1E293B',
            padding: 14,
            marginBottom: 14,
          }}
        >
          <Text style={{ color: '#F8FAFC', fontSize: 14, fontWeight: '800', marginBottom: 10 }}>
            Add Guardrail Rule
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, marginBottom: 10 }}
          >
            {FEATURED_SHIELD_TOKENS.map((t) => {
              const active = selectedMint === t.mint
              return (
                <Pressable
                  key={t.mint}
                  onPress={() => {
                    setSelectedMint(t.mint)
                    setSelectedSymbol(t.symbol)
                  }}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: active ? '#14F195' : '#162235',
                  }}
                >
                  <Text
                    style={{
                      color: active ? '#04120B' : '#CBD5E1',
                      fontSize: 11,
                      fontWeight: '800',
                    }}
                  >
                    ${t.symbol}
                  </Text>
                </Pressable>
              )
            })}
          </ScrollView>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {(Object.keys(RULE_LABELS) as AlertRuleType[]).map((t) => {
              const active = ruleType === t
              return (
                <Pressable
                  key={t}
                  onPress={() => setRuleType(t)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 8,
                    backgroundColor: active ? '#1E3A8A' : '#111827',
                    borderWidth: 1,
                    borderColor: active ? '#3B82F6' : '#1E293B',
                  }}
                >
                  <Text style={{ color: '#E2E8F0', fontSize: 11, fontWeight: '600' }}>
                    {RULE_LABELS[t]}
                  </Text>
                </Pressable>
              )
            })}
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={thresholdText}
              onChangeText={setThresholdText}
              keyboardType="decimal-pad"
              placeholder="Threshold value"
              placeholderTextColor="#64748B"
              style={{
                flex: 1,
                backgroundColor: '#070B14',
                borderWidth: 1,
                borderColor: '#1E293B',
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 9,
                color: '#F8FAFC',
                fontSize: 13,
              }}
            />
            <Pressable
              onPress={() => void handleAddRule()}
              style={{
                backgroundColor: '#1E293B',
                borderRadius: 10,
                paddingHorizontal: 16,
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#14F195', fontSize: 12, fontWeight: '800' }}>+ Add</Text>
            </Pressable>
          </View>
        </View>

        {/* Background Fetch Toggle */}
        <View
          style={{
            backgroundColor: '#0D1524',
            borderRadius: 14,
            borderWidth: 1,
            borderColor: '#1E293B',
            padding: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ color: '#F8FAFC', fontSize: 13, fontWeight: '700' }}>
              Background Guardrail Monitor
            </Text>
            <Text style={{ color: '#64748B', fontSize: 11, marginTop: 2 }}>
              Periodically checks CoinGecko via proxy and alerts your Android shade.
            </Text>
          </View>
          <Switch
            value={bgEnabled}
            onValueChange={(v) => void handleToggleBg(v)}
            trackColor={{ false: '#334155', true: '#10B981' }}
            thumbColor="#F8FAFC"
          />
        </View>

        <CoinGeckoAttribution />
      </ScrollView>
    </SafeAreaView>
  )
}
