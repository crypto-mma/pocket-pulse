import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { fetchTokenShieldWithCache } from '@/features/pocketpulse/api'
import {
  FEATURED_SHIELD_TOKENS,
  SKR_MINT,
  extractSolanaMint,
  formatPct,
  formatUsd,
  shortAddr,
} from '@/features/pocketpulse/config'
import type { ShieldGrade } from '@/features/pocketpulse/types'
import { CoinGeckoAttribution } from '@/features/pocketpulse/ui/coingecko-attribution'
import { OhlcvSparkline } from '@/features/pocketpulse/ui/ohlcv-sparkline'
import { formatError } from '@/features/wallet/util/format-error'

const GRADE_COLORS: Record<ShieldGrade, { bg: string; border: string; text: string }> = {
  A: { bg: '#0B2E23', border: '#14F195', text: '#14F195' },
  B: { bg: '#0F2A33', border: '#38BDF8', text: '#38BDF8' },
  C: { bg: '#33280B', border: '#FACC15', text: '#FACC15' },
  D: { bg: '#3A1F0B', border: '#FB923C', text: '#FB923C' },
  F: { bg: '#3B111C', border: '#FB7185', text: '#FB7185' },
}

export default function ShieldScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ mint?: string; shared?: string }>()

  const [activeMint, setActiveMint] = useState<string>(SKR_MINT)
  const [mintInput, setMintInput] = useState<string>(SKR_MINT)
  const [shareBanner, setShareBanner] = useState<string | null>(null)

  // Handle deep links & Android Share Sheet (ACTION_SEND) intents
  useEffect(() => {
    if (typeof params.shared === 'string' && params.shared.trim()) {
      const extracted = extractSolanaMint(params.shared)
      if (extracted) {
        setActiveMint(extracted)
        setMintInput(extracted)
        setShareBanner(`Opened from Android Share Sheet (${shortAddr(extracted, 6)})`)
      } else {
        setShareBanner(`Shared text received — no valid Solana mint found in: "${params.shared.slice(0, 48)}"`)
      }
      return
    }
    if (typeof params.mint === 'string' && params.mint.trim().length >= 32) {
      setActiveMint(params.mint.trim())
      setMintInput(params.mint.trim())
      setShareBanner(null)
    }
  }, [params.mint, params.shared])

  const shieldQuery = useQuery({
    queryKey: ['token-shield', activeMint],
    queryFn: () => fetchTokenShieldWithCache(activeMint),
    staleTime: 25_000,
  })

  const shield = shieldQuery.data?.data ?? null
  const isOffline = shieldQuery.data?.isOfflineCache ?? false

  const handleInspect = () => {
    const candidate = extractSolanaMint(mintInput) ?? mintInput.trim()
    if (!candidate) return
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setActiveMint(candidate)
    setShareBanner(null)
  }

  const gradeStyle = shield ? GRADE_COLORS[shield.grade] : GRADE_COLORS.B

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#070B14' }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={shieldQuery.isRefetching}
            onRefresh={() => void shieldQuery.refetch()}
            tintColor="#14F195"
          />
        }
      >
        {/* Header */}
        <View style={{ marginBottom: 10 }}>
          <Text style={{ color: '#F8FAFC', fontSize: 22, fontWeight: '800' }}>Token Shield</Text>
          <Text style={{ color: '#64748B', fontSize: 12, marginTop: 2 }}>
            Mint/Freeze Audit · Top 40 Whale Concentration · 24h OHLCV · Share Sheet Ready
          </Text>
        </View>

        <CoinGeckoAttribution compact />

        {shareBanner && (
          <View
            style={{
              backgroundColor: '#13243B',
              borderColor: '#38BDF8',
              borderWidth: 1,
              borderRadius: 12,
              padding: 10,
              marginBottom: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Ionicons name="share-social" size={16} color="#38BDF8" />
            <Text style={{ color: '#E0F2FE', fontSize: 12, flex: 1 }}>{shareBanner}</Text>
          </View>
        )}

        {/* Quick Token Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, marginBottom: 10 }}
        >
          {FEATURED_SHIELD_TOKENS.map((tok) => {
            const selected = activeMint === tok.mint
            return (
              <Pressable
                key={tok.mint}
                onPress={() => {
                  setActiveMint(tok.mint)
                  setMintInput(tok.mint)
                  setShareBanner(null)
                }}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: selected ? '#14F195' : '#0E1626',
                  borderWidth: 1,
                  borderColor: selected ? '#14F195' : '#1E293B',
                }}
              >
                <Text
                  style={{
                    color: selected ? '#04120B' : '#CBD5E1',
                    fontSize: 12,
                    fontWeight: '800',
                  }}
                >
                  ${tok.symbol}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>

        {/* Mint Search Box */}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <TextInput
            value={mintInput}
            onChangeText={setMintInput}
            placeholder="Paste Solana mint address or shared text…"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
            autoCorrect={false}
            style={{
              flex: 1,
              backgroundColor: '#0E1626',
              borderWidth: 1,
              borderColor: '#1E293B',
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 9,
              color: '#F8FAFC',
              fontSize: 12,
            }}
            onSubmitEditing={handleInspect}
          />
          <Pressable
            onPress={handleInspect}
            style={{
              backgroundColor: '#1E293B',
              borderRadius: 10,
              paddingHorizontal: 14,
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#14F195', fontSize: 12, fontWeight: '700' }}>X-Ray</Text>
          </Pressable>
        </View>

        {isOffline && (
          <View
            style={{
              backgroundColor: '#3B2508',
              borderWidth: 1,
              borderColor: '#F59E0B',
              borderRadius: 10,
              padding: 10,
              marginBottom: 12,
            }}
          >
            <Text style={{ color: '#FEF3C7', fontSize: 12 }}>
              Offline — showing last cached Token Shield report.
            </Text>
          </View>
        )}

        {shieldQuery.isLoading && !shield ? (
          <View
            style={{
              backgroundColor: '#0D1524',
              borderRadius: 18,
              borderWidth: 1,
              borderColor: '#1E293B',
              padding: 36,
              alignItems: 'center',
              gap: 10,
            }}
          >
            <ActivityIndicator size="large" color="#14F195" />
            <Text style={{ color: '#94A3B8', fontSize: 13 }}>
              Scanning CoinGecko token security & top holders…
            </Text>
          </View>
        ) : shieldQuery.isError && !shield ? (
          <View
            style={{
              backgroundColor: '#2B111A',
              borderRadius: 16,
              borderWidth: 1,
              borderColor: '#F43F5E',
              padding: 16,
            }}
          >
            <Text style={{ color: '#FDA4AF', fontSize: 13, fontWeight: '700' }}>
              Token Shield lookup failed
            </Text>
            <Text style={{ color: '#FECDD3', fontSize: 12, marginTop: 4 }}>
              {formatError(shieldQuery.error)}
            </Text>
          </View>
        ) : shield ? (
          <>
            {/* Grade & Market Overview Card */}
            <View
              style={{
                backgroundColor: '#0E1729',
                borderRadius: 20,
                borderWidth: 1,
                borderColor: gradeStyle.border,
                padding: 16,
                marginBottom: 14,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#F8FAFC', fontSize: 20, fontWeight: '800' }}>
                    {shield.name}{' '}
                    <Text style={{ color: '#94A3B8', fontSize: 14 }}>${shield.symbol}</Text>
                  </Text>
                  <Text style={{ color: '#64748B', fontSize: 11, marginTop: 2 }}>
                    {shortAddr(shield.mint, 8)}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 8 }}>
                    <Text
                      style={{
                        color: '#F8FAFC',
                        fontSize: 24,
                        fontWeight: '800',
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {formatUsd(shield.priceUsd)}
                    </Text>
                    <Text
                      style={{
                        color: (shield.change24hPct ?? 0) >= 0 ? '#14F195' : '#FB7185',
                        fontSize: 13,
                        fontWeight: '700',
                      }}
                    >
                      {formatPct(shield.change24hPct)} (24h)
                    </Text>
                  </View>
                </View>

                <View
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: 18,
                    backgroundColor: gradeStyle.bg,
                    borderWidth: 2,
                    borderColor: gradeStyle.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: gradeStyle.text, fontSize: 28, fontWeight: '900' }}>
                    {shield.grade}
                  </Text>
                  <Text style={{ color: gradeStyle.text, fontSize: 10, fontWeight: '700' }}>
                    {shield.gradeScore}/100
                  </Text>
                </View>
              </View>

              <Text style={{ color: '#CBD5E1', fontSize: 12, marginTop: 10 }}>
                {shield.riskSummary}
              </Text>

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginTop: 12,
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderTopColor: '#1E293B',
                }}
              >
                <View>
                  <Text style={{ color: '#64748B', fontSize: 10 }}>LIQUIDITY</Text>
                  <Text style={{ color: '#F8FAFC', fontSize: 12, fontWeight: '700' }}>
                    {formatUsd(shield.liquidityUsd, true)}
                  </Text>
                </View>
                <View>
                  <Text style={{ color: '#64748B', fontSize: 10 }}>24H VOL</Text>
                  <Text style={{ color: '#F8FAFC', fontSize: 12, fontWeight: '700' }}>
                    {formatUsd(shield.volume24hUsd, true)}
                  </Text>
                </View>
                <View>
                  <Text style={{ color: '#64748B', fontSize: 10 }}>FDV</Text>
                  <Text style={{ color: '#F8FAFC', fontSize: 12, fontWeight: '700' }}>
                    {formatUsd(shield.fdvUsd, true)}
                  </Text>
                </View>
                <View>
                  <Text style={{ color: '#64748B', fontSize: 10 }}>GT SCORE</Text>
                  <Text style={{ color: '#14F195', fontSize: 12, fontWeight: '700' }}>
                    {shield.gtScore !== null ? `${shield.gtScore.toFixed(1)}` : '—'}
                  </Text>
                </View>
              </View>
            </View>

            {/* 24h Native SVG OHLCV Chart */}
            <View style={{ marginBottom: 14 }}>
              <OhlcvSparkline candles={shield.ohlcv24h} />
            </View>

            {/* Top 10 / Top 40 Whale Concentration Card */}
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
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <Text style={{ color: '#F8FAFC', fontSize: 14, fontWeight: '800' }}>
                  Whale Holder Concentration
                </Text>
                <Text style={{ color: '#94A3B8', fontSize: 11 }}>
                  {shield.holders.count ? `${shield.holders.count.toLocaleString()} holders` : 'Indexed'}
                </Text>
              </View>

              <HolderBar
                label="Top 10 Holders"
                pct={shield.holders.top10Pct}
                color={
                  (shield.holders.top10Pct ?? 0) >= 65
                    ? '#FB7185'
                    : (shield.holders.top10Pct ?? 0) >= 40
                      ? '#FACC15'
                      : '#14F195'
                }
              />
              <HolderBar
                label="Top 40 Combined"
                pct={shield.holders.top40Pct}
                color="#A855F7"
              />
              <HolderBar
                label="Rest of Supply"
                pct={shield.holders.restPct}
                color="#38BDF8"
              />
            </View>

            {/* Security Signals Breakdown */}
            <View
              style={{
                backgroundColor: '#0D1524',
                borderRadius: 16,
                borderWidth: 1,
                borderColor: '#1E293B',
                padding: 14,
                marginBottom: 14,
                gap: 10,
              }}
            >
              <Text style={{ color: '#F8FAFC', fontSize: 14, fontWeight: '800' }}>
                Authority & Risk Signals
              </Text>
              {shield.signals.map((sig) => {
                const badgeColor =
                  sig.status === 'safe'
                    ? '#14F195'
                    : sig.status === 'warn'
                      ? '#FACC15'
                      : sig.status === 'danger'
                        ? '#FB7185'
                        : '#94A3B8'
                return (
                  <View
                    key={sig.key}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    <View
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        backgroundColor: badgeColor,
                        marginTop: 4,
                      }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#E2E8F0', fontSize: 12, fontWeight: '700' }}>
                        {sig.label}{' '}
                        <Text style={{ color: badgeColor, fontSize: 10 }}>
                          [{sig.status.toUpperCase()}]
                        </Text>
                      </Text>
                      <Text style={{ color: '#94A3B8', fontSize: 11, marginTop: 1 }}>
                        {sig.detail}
                      </Text>
                    </View>
                  </View>
                )
              })}
            </View>

            {/* Action CTAs */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/alerts',
                    params: {
                      mint: shield.mint,
                      symbol: shield.symbol,
                      priceUsd: shield.priceUsd ? String(shield.priceUsd) : '',
                    },
                  })
                }
                style={{
                  flex: 1,
                  backgroundColor: '#172554',
                  borderWidth: 1,
                  borderColor: '#3B82F6',
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#BFDBFE', fontSize: 12, fontWeight: '800' }}>
                  + Set Guardrail Alert
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/action',
                    params: {
                      mint: shield.mint,
                      symbol: shield.symbol,
                      priceUsd: shield.priceUsd ? String(shield.priceUsd) : '',
                      trigger: `Shield Grade ${shield.grade}`,
                    },
                  })
                }
                style={{
                  flex: 1,
                  backgroundColor: '#14F195',
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#04120B', fontSize: 12, fontWeight: '800' }}>
                  Profit-Lock via MWA
                </Text>
              </Pressable>
            </View>
          </>
        ) : null}

        <CoinGeckoAttribution />
      </ScrollView>
    </SafeAreaView>
  )
}

function HolderBar({
  label,
  pct,
  color,
}: {
  label: string
  pct: number | null
  color: string
}) {
  const clamped = pct !== null ? Math.max(0, Math.min(100, pct)) : 0
  return (
    <View style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text style={{ color: '#CBD5E1', fontSize: 12 }}>{label}</Text>
        <Text style={{ color: '#F8FAFC', fontSize: 12, fontWeight: '700' }}>
          {pct !== null ? `${pct.toFixed(1)}%` : '—'}
        </Text>
      </View>
      <View
        style={{
          height: 8,
          borderRadius: 4,
          backgroundColor: '#1E293B',
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            height: 8,
            width: `${clamped}%`,
            backgroundColor: color,
            borderRadius: 4,
          }}
        />
      </View>
    </View>
  )
}
