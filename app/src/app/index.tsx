import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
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
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { fetchWalletPulseWithCache } from '@/features/pocketpulse/api'
import {
  MAINNET_PRESET_WALLETS,
  SKR_MINT,
  formatPct,
  formatSignedUsd,
  formatUsd,
  shortAddr,
} from '@/features/pocketpulse/config'
import { executeDevnetAirdrop } from '@/features/pocketpulse/solana-actions'
import {
  loadAlertRules,
  loadLensAddress,
  loadSgtStatus,
  saveLensAddress,
} from '@/features/pocketpulse/storage'
import type { VerifySgtResponse } from '@/features/pocketpulse/types'
import { CoinGeckoAttribution } from '@/features/pocketpulse/ui/coingecko-attribution'
import {
  buildWidgetSnapshot,
  syncPocketPulseWidget,
} from '@/features/pocketpulse/widget/widget-task-handler'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { formatError } from '@/features/wallet/util/format-error'

export default function PulseScreen() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { account, client, connect, disconnect } = useMobileWallet()
  const { cluster } = useAppCluster()

  const [mode, setMode] = useState<'lens' | 'connected'>('lens')
  const [lensTarget, setLensTarget] = useState<string>(MAINNET_PRESET_WALLETS[0].address)
  const [searchInput, setSearchInput] = useState<string>('')
  const [sgtStatus, setSgtStatus] = useState<VerifySgtResponse | null>(null)
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'ok' | 'err' | 'info'
    text: string
  } | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [airdropping, setAirdropping] = useState(false)
  const [syncingWidget, setSyncingWidget] = useState(false)

  useEffect(() => {
    void loadLensAddress().then((addr) => setLensTarget(addr))
    void loadSgtStatus().then((st) => setSgtStatus(st))
  }, [])

  const connectedAddr = account?.address?.toString() ?? null
  const activeQueryTarget = mode === 'connected' && connectedAddr ? connectedAddr : lensTarget

  const balanceQuery = useGetBalance(account?.address)
  const skrDomainQuery = useGetPrimarySkrDomain(account?.address)

  const pulseQuery = useQuery({
    queryKey: ['wallet-pulse', activeQueryTarget],
    queryFn: () => fetchWalletPulseWithCache(activeQueryTarget),
    staleTime: 25_000,
  })

  const pulse = pulseQuery.data?.data ?? null
  const isOffline = pulseQuery.data?.isOfflineCache ?? false

  const devnetSol =
    account && balanceQuery.data?.value !== undefined
      ? Number(balanceQuery.data.value) / 1_000_000_000
      : null

  const handleConnect = useCallback(async () => {
    setConnecting(true)
    setStatusBanner(null)
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      await connect()
      setStatusBanner({
        kind: 'ok',
        text: 'Wallet connected via MWA. Open Action to check an exit or verify your Seeker.',
      })
    } catch (err) {
      setStatusBanner({ kind: 'err', text: formatError(err) })
    } finally {
      setConnecting(false)
    }
  }, [connect])

  const handleDisconnect = useCallback(async () => {
    try {
      await disconnect()
      setMode('lens')
      setStatusBanner({ kind: 'info', text: 'Wallet disconnected.' })
    } catch (err) {
      setStatusBanner({ kind: 'err', text: formatError(err) })
    }
  }, [disconnect])

  const handleAirdrop = useCallback(async () => {
    if (!account) return
    setAirdropping(true)
    setStatusBanner(null)
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
      const sig = await executeDevnetAirdrop(cluster.url, account.address)
      await queryClient.invalidateQueries({ queryKey: ['get-balance'] })
      setStatusBanner({
        kind: 'ok',
        text: `Devnet 1 SOL Airdrop sent (${shortAddr(sig, 6)}). Balance updates in ~5s.`,
      })
    } catch (err) {
      setStatusBanner({
        kind: 'err',
        text: `Devnet faucet rate-limited or unavailable (${formatError(err)}). You can also top up at faucet.solana.com.`,
      })
    } finally {
      setAirdropping(false)
    }
  }, [account, cluster.url, queryClient])

  const handleSelectLens = useCallback(async (target: string) => {
    const cleaned = target.trim()
    if (!cleaned) return
    setMode('lens')
    setLensTarget(cleaned)
    await saveLensAddress(cleaned)
    setStatusBanner(null)
  }, [])

  const handleSyncWidget = useCallback(async () => {
    if (!pulse) return
    setSyncingWidget(true)
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      const rules = await loadAlertRules()
      const activeCount = rules.filter((r) => r.enabled).length
      const snap = buildWidgetSnapshot(pulse, activeCount)
      await syncPocketPulseWidget(snap)
      setStatusBanner({
        kind: 'ok',
        text: 'Android Home Screen Widget synced! Long-press your home screen → Widgets → PocketPulse (4×2).',
      })
    } catch (err) {
      setStatusBanner({ kind: 'err', text: formatError(err) })
    } finally {
      setSyncingWidget(false)
    }
  }, [pulse])

  // Auto-keep widget snapshot fresh whenever live pulse loads
  useEffect(() => {
    if (!pulse || isOffline) return
    void loadAlertRules().then((rules) => {
      const snap = buildWidgetSnapshot(pulse, rules.filter((r) => r.enabled).length)
      void syncPocketPulseWidget(snap)
    })
  }, [pulse, isOffline])

  const isDevnet = cluster.id === 'solana:devnet'
  const pnlPositive = (pulse?.unrealizedPnlUsd ?? 0) >= 0

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#070B14' }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={pulseQuery.isRefetching}
            onRefresh={() => {
              void pulseQuery.refetch()
              if (account) void balanceQuery.refetch()
            }}
            tintColor="#14F195"
          />
        }
      >
        {/* Top Bar */}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            marginBottom: 14,
          }}
        >
          <View style={{ flex: 1, flexShrink: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text
                style={{ color: '#F8FAFC', fontSize: 20, fontWeight: '800' }}
                numberOfLines={1}
              >
                PocketPulse
              </Text>
              <View
                style={{
                  backgroundColor: isDevnet ? '#1E293B' : '#0D3B2E',
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: isDevnet ? '#475569' : '#14F195',
                }}
              >
                <Text
                  style={{
                    color: isDevnet ? '#93C5FD' : '#14F195',
                    fontSize: 9,
                    fontWeight: '700',
                  }}
                >
                  {cluster.label.toUpperCase()}
                </Text>
              </View>
            </View>
            <Text style={{ color: '#64748B', fontSize: 10, marginTop: 2 }} numberOfLines={1}>
              Solana PnL Widget · Whale Shield · MWA
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {account ? (
              <Pressable
                onPress={handleDisconnect}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  backgroundColor: '#0D2A24',
                  borderWidth: 1,
                  borderColor: '#14F195',
                  paddingHorizontal: 9,
                  paddingVertical: 7,
                  borderRadius: 999,
                }}
              >
                <View
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: '#14F195',
                  }}
                />
                <Text style={{ color: '#F8FAFC', fontSize: 11, fontWeight: '700' }}>
                  {skrDomainQuery.data || shortAddr(account.address.toString(), 4)}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={handleConnect}
                disabled={connecting}
                style={{
                  backgroundColor: '#14F195',
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  borderRadius: 999,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                {connecting ? (
                  <ActivityIndicator size="small" color="#04120B" />
                ) : (
                  <Ionicons name="wallet" size={13} color="#04120B" />
                )}
                <Text style={{ color: '#04120B', fontSize: 11, fontWeight: '800' }}>
                  Connect MWA
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => router.push('/settings')}
              accessibilityLabel="Open Settings"
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: '#111827',
                borderWidth: 1,
                borderColor: '#1E293B',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="settings-outline" size={17} color="#CBD5E1" />
            </Pressable>
          </View>
        </View>

        {/* Official CoinGecko Attribution (Above the Fold) */}
        <CoinGeckoAttribution compact />

        {/* Status Toast Banner */}
        {statusBanner && (
          <View
            style={{
              backgroundColor:
                statusBanner.kind === 'ok'
                  ? '#0B2E23'
                  : statusBanner.kind === 'err'
                    ? '#35121B'
                    : '#132034',
              borderColor:
                statusBanner.kind === 'ok'
                  ? '#10B981'
                  : statusBanner.kind === 'err'
                    ? '#F43F5E'
                    : '#3B82F6',
              borderWidth: 1,
              borderRadius: 12,
              padding: 12,
              marginBottom: 12,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Text style={{ color: '#F1F5F9', fontSize: 12, flex: 1 }}>
              {statusBanner.text}
            </Text>
            <Pressable onPress={() => setStatusBanner(null)}>
              <Ionicons name="close" size={16} color="#94A3B8" />
            </Pressable>
          </View>
        )}

        {/* Connected MWA Wallet Status Bar */}
        {account && (
          <View
            style={{
              backgroundColor: '#0E1729',
              borderRadius: 16,
              borderWidth: 1,
              borderColor: '#1E3A34',
              padding: 14,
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
              <View>
                <Text style={{ color: '#94A3B8', fontSize: 11, fontWeight: '600' }}>
                  CONNECTED MWA WALLET ({cluster.label})
                </Text>
                <Text
                  style={{
                    color: '#F8FAFC',
                    fontSize: 18,
                    fontWeight: '800',
                    marginTop: 2,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {devnetSol !== null ? `${devnetSol.toFixed(4)} SOL` : 'Loading SOL…'}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <View
                  style={{
                    backgroundColor: sgtStatus?.hasSgt ? '#1E1B4B' : '#162235',
                    borderColor: sgtStatus?.hasSgt ? '#A855F7' : '#334155',
                    borderWidth: 1,
                    borderRadius: 999,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                  }}
                >
                  <Text
                    style={{
                      color: sgtStatus?.hasSgt ? '#D8B4FE' : '#CBD5E1',
                      fontSize: 10,
                      fontWeight: '700',
                    }}
                  >
                    {sgtStatus?.verified
                      ? sgtStatus.hasSgt
                        ? 'Seeker Verified (10 slots)'
                        : 'SIWS Verified (3 slots)'
                      : 'Not SIWS Verified'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {isDevnet && (
                <Pressable
                  onPress={handleAirdrop}
                  disabled={airdropping}
                  style={{
                    flex: 1,
                    backgroundColor: '#172554',
                    borderWidth: 1,
                    borderColor: '#3B82F6',
                    borderRadius: 10,
                    paddingVertical: 9,
                    alignItems: 'center',
                    flexDirection: 'row',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  {airdropping ? (
                    <ActivityIndicator size="small" color="#93C5FD" />
                  ) : (
                    <Ionicons name="water" size={14} color="#93C5FD" />
                  )}
                  <Text style={{ color: '#BFDBFE', fontSize: 12, fontWeight: '700' }}>
                    Request Devnet SOL
                  </Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => router.push('/action')}
                style={{
                  flex: 1,
                  backgroundColor: '#14F195',
                  borderRadius: 10,
                  paddingVertical: 9,
                  alignItems: 'center',
                  flexDirection: 'row',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Ionicons name="flash" size={14} color="#04120B" />
                <Text style={{ color: '#04120B', fontSize: 12, fontWeight: '800' }}>
                  Exit / Verify
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Mode Switcher: Live Mainnet Lens vs Connected Wallet */}
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: '#0E1626',
            borderRadius: 12,
            padding: 4,
            borderWidth: 1,
            borderColor: '#1E293B',
            marginBottom: 12,
          }}
        >
          <Pressable
            onPress={() => setMode('lens')}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 9,
              backgroundColor: mode === 'lens' ? '#1E293B' : 'transparent',
              alignItems: 'center',
            }}
          >
            <Text
              style={{
                color: mode === 'lens' ? '#14F195' : '#94A3B8',
                fontSize: 12,
                fontWeight: '700',
              }}
            >
              Live Mainnet Lens
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (!account) {
                void handleConnect()
              } else {
                setMode('connected')
              }
            }}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 9,
              backgroundColor: mode === 'connected' ? '#1E293B' : 'transparent',
              alignItems: 'center',
            }}
          >
            <Text
              style={{
                color: mode === 'connected' ? '#14F195' : '#94A3B8',
                fontSize: 12,
                fontWeight: '700',
              }}
            >
              Connected Wallet
            </Text>
          </Pressable>
        </View>

        {/* Live Mainnet Lens Controls */}
        {mode === 'lens' && (
          <View style={{ marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
              {MAINNET_PRESET_WALLETS.map((preset) => {
                const selected = lensTarget === preset.address
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => void handleSelectLens(preset.address)}
                    style={{
                      flex: 1,
                      backgroundColor: selected ? '#112A24' : '#0E1626',
                      borderColor: selected ? '#14F195' : '#1E293B',
                      borderWidth: 1,
                      borderRadius: 12,
                      padding: 10,
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? '#14F195' : '#E2E8F0',
                        fontSize: 12,
                        fontWeight: '700',
                      }}
                      numberOfLines={1}
                    >
                      {preset.label}
                    </Text>
                    <Text style={{ color: '#64748B', fontSize: 10, marginTop: 2 }} numberOfLines={1}>
                      {shortAddr(preset.address, 5)}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder="Paste Solana wallet or .skr domain (e.g. jup.skr)"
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
                onSubmitEditing={() => void handleSelectLens(searchInput)}
              />
              <Pressable
                onPress={() => void handleSelectLens(searchInput || 'jup.skr')}
                style={{
                  backgroundColor: '#1E293B',
                  borderRadius: 10,
                  paddingHorizontal: 14,
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: '#14F195', fontSize: 12, fontWeight: '700' }}>Lookup</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Offline Banner (TC-12) */}
        {isOffline && (
          <View
            style={{
              backgroundColor: '#3B2508',
              borderWidth: 1,
              borderColor: '#F59E0B',
              borderRadius: 10,
              padding: 10,
              marginBottom: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Ionicons name="cloud-offline" size={16} color="#FBBF24" />
            <Text style={{ color: '#FEF3C7', fontSize: 12, flex: 1 }}>
              Offline — showing last cached CoinGecko snapshot. Pull down to reconnect.
            </Text>
          </View>
        )}

        {/* Portfolio Hero Card */}
        {pulseQuery.isLoading && !pulse ? (
          <View
            style={{
              backgroundColor: '#0D1524',
              borderRadius: 18,
              borderWidth: 1,
              borderColor: '#1E293B',
              padding: 32,
              alignItems: 'center',
              gap: 10,
            }}
          >
            <ActivityIndicator size="large" color="#14F195" />
            <Text style={{ color: '#94A3B8', fontSize: 13 }}>
              Loading live CoinGecko Solana portfolio…
            </Text>
          </View>
        ) : pulseQuery.isError && !pulse ? (
          <View
            style={{
              backgroundColor: '#2B111A',
              borderRadius: 16,
              borderWidth: 1,
              borderColor: '#F43F5E',
              padding: 16,
              gap: 8,
            }}
          >
            <Text style={{ color: '#FDA4AF', fontSize: 13, fontWeight: '700' }}>
              Unable to load wallet pulse
            </Text>
            <Text style={{ color: '#FECDD3', fontSize: 12 }}>
              {formatError(pulseQuery.error)}
            </Text>
            <Pressable
              onPress={() => void pulseQuery.refetch()}
              style={{
                alignSelf: 'flex-start',
                backgroundColor: '#F43F5E',
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Retry</Text>
            </Pressable>
          </View>
        ) : pulse ? (
          <>
            <View
              style={{
                backgroundColor: '#0E1729',
                borderRadius: 20,
                borderWidth: 1,
                borderColor: '#1E3A34',
                padding: 18,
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
                <View
                  style={{
                    backgroundColor: '#172554',
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderWidth: 1,
                    borderColor: '#3B82F6',
                  }}
                >
                  <Text style={{ color: '#93C5FD', fontSize: 10, fontWeight: '700' }}>
                    {pulse.readOnlyLabel}
                  </Text>
                </View>
                <Text style={{ color: '#94A3B8', fontSize: 11 }}>
                  {pulse.resolvedFromDomain ||
                    pulse.primarySkrDomain ||
                    shortAddr(pulse.address, 5)}
                </Text>
              </View>

              <Text
                style={{
                  color: '#F8FAFC',
                  fontSize: 34,
                  fontWeight: '800',
                  marginTop: 12,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {formatUsd(pulse.totalValueUsd)}
              </Text>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                <View
                  style={{
                    backgroundColor: pnlPositive ? '#0D3B2E' : '#3F1422',
                    borderRadius: 10,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                  }}
                >
                  <Text
                    style={{
                      color: pnlPositive ? '#34D399' : '#FB7185',
                      fontSize: 12,
                      fontWeight: '700',
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {pulse.pnlMode === 'analyst' ? 'Unrealized PnL' : '24h change'}{' '}
                    {formatSignedUsd(pulse.unrealizedPnlUsd)} ({formatPct(pulse.change24hPct)})
                  </Text>
                </View>

                <View
                  style={{
                    backgroundColor: '#162235',
                    borderRadius: 10,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                  }}
                >
                  <Text
                    style={{
                      color: '#CBD5E1',
                      fontSize: 12,
                      fontWeight: '600',
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {pulse.realizedPnlUsd !== null
                      ? `Realized PnL: ${formatSignedUsd(pulse.realizedPnlUsd)}`
                      : 'Realized PnL needs CoinGecko wallet PnL (Analyst key)'}
                  </Text>
                </View>
              </View>

              {pulse.topMover && (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/shield',
                      params: { mint: pulse.topMover?.mint ?? SKR_MINT },
                    })
                  }
                  style={{
                    marginTop: 12,
                    backgroundColor: '#111D32',
                    borderRadius: 12,
                    padding: 10,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#94A3B8', fontSize: 12 }}>
                    24h Top Mover:{' '}
                    <Text style={{ color: '#F8FAFC', fontWeight: '700' }}>
                      {pulse.topMover.symbol}
                    </Text>
                  </Text>
                  <Text
                    style={{
                      color: pulse.topMover.change24hPct >= 0 ? '#14F195' : '#FB7185',
                      fontSize: 12,
                      fontWeight: '800',
                    }}
                  >
                    {formatPct(pulse.topMover.change24hPct)} · Inspect →
                  </Text>
                </Pressable>
              )}

              {/* Sync to Android Home Widget CTA */}
              <Pressable
                onPress={handleSyncWidget}
                disabled={syncingWidget}
                style={{
                  marginTop: 12,
                  backgroundColor: '#14F195',
                  borderRadius: 12,
                  paddingVertical: 11,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <Ionicons name="apps" size={16} color="#04120B" />
                <Text style={{ color: '#04120B', fontSize: 13, fontWeight: '800' }}>
                  {syncingWidget ? 'Syncing Widget…' : 'Sync to Android Home Widget (4×2)'}
                </Text>
              </Pressable>
            </View>

            {/* $SKR Seeker Ecosystem Telemetry Card */}
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/shield',
                  params: { mint: SKR_MINT },
                })
              }
              style={{
                backgroundColor: '#131126',
                borderRadius: 18,
                borderWidth: 1,
                borderColor: '#4C1D95',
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
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      backgroundColor: '#581C87',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ color: '#E9D5FF', fontWeight: '900', fontSize: 12 }}>SKR</Text>
                  </View>
                  <View>
                    <Text style={{ color: '#F8FAFC', fontSize: 15, fontWeight: '800' }}>
                      $SKR Seeker Pulse
                    </Text>
                    <Text style={{ color: '#A78BFA', fontSize: 11 }}>
                      Staking Epoch: {pulse.skr.stakingEpochHours}h · Tap for Shield X-Ray
                    </Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text
                    style={{
                      color: '#F8FAFC',
                      fontSize: 16,
                      fontWeight: '800',
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {formatUsd(pulse.skr.priceUsd)}
                  </Text>
                  <Text
                    style={{
                      color: (pulse.skr.change24hPct ?? 0) >= 0 ? '#14F195' : '#FB7185',
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {formatPct(pulse.skr.change24hPct)} (24h)
                  </Text>
                </View>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginTop: 12,
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderTopColor: '#2E1065',
                }}
              >
                <View>
                  <Text style={{ color: '#94A3B8', fontSize: 10 }}>LIQUIDITY</Text>
                  <Text style={{ color: '#E2E8F0', fontSize: 12, fontWeight: '700' }}>
                    {formatUsd(pulse.skr.liquidityUsd, true)}
                  </Text>
                </View>
                <View>
                  <Text style={{ color: '#94A3B8', fontSize: 10 }}>HOLDERS</Text>
                  <Text style={{ color: '#E2E8F0', fontSize: 12, fontWeight: '700' }}>
                    {pulse.skr.holdersCount ? pulse.skr.holdersCount.toLocaleString() : '—'}
                  </Text>
                </View>
                <View>
                  <Text style={{ color: '#94A3B8', fontSize: 10 }}>TOP 10 WHALES</Text>
                  <Text style={{ color: '#FDE047', fontSize: 12, fontWeight: '700' }}>
                    {pulse.skr.top10HolderPct !== null ? `${pulse.skr.top10HolderPct}%` : '—'}
                  </Text>
                </View>
                <View>
                  <Text style={{ color: '#94A3B8', fontSize: 10 }}>GT SCORE</Text>
                  <Text style={{ color: '#14F195', fontSize: 12, fontWeight: '700' }}>
                    {pulse.skr.gtScore !== null ? `${pulse.skr.gtScore.toFixed(0)}/100` : '—'}
                  </Text>
                </View>
              </View>
            </Pressable>

            {/* Holdings List */}
            <Text
              style={{
                color: '#94A3B8',
                fontSize: 12,
                fontWeight: '700',
                letterSpacing: 0.6,
                marginBottom: 8,
              }}
            >
              HOLDINGS ({pulse.holdings.length}) · TAP FOR SHIELD X-RAY
            </Text>
            <View
              style={{
                backgroundColor: '#0D1524',
                borderRadius: 16,
                borderWidth: 1,
                borderColor: '#1E293B',
                overflow: 'hidden',
                marginBottom: 16,
              }}
            >
              {pulse.holdings.map((h, idx) => (
                <Pressable
                  key={`${h.mint}-${idx}`}
                  onPress={() =>
                    router.push({
                      pathname: '/shield',
                      params: { mint: h.mint },
                    })
                  }
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    borderBottomWidth: idx < pulse.holdings.length - 1 ? 1 : 0,
                    borderBottomColor: '#1E293B',
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#F8FAFC', fontSize: 14, fontWeight: '700' }}>
                      {h.symbol}{' '}
                      <Text style={{ color: '#64748B', fontSize: 11, fontWeight: '500' }}>
                        {h.name}
                      </Text>
                    </Text>
                    <Text style={{ color: '#94A3B8', fontSize: 11, marginTop: 2 }}>
                      {h.balance.toLocaleString()} @ {formatUsd(h.priceUsd)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      style={{
                        color: '#F8FAFC',
                        fontSize: 14,
                        fontWeight: '700',
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {formatUsd(h.valueUsd)}
                    </Text>
                    <Text
                      style={{
                        color:
                          h.change24hPct === null
                            ? '#64748B'
                            : h.change24hPct >= 0
                              ? '#14F195'
                              : '#FB7185',
                        fontSize: 11,
                        fontWeight: '600',
                      }}
                    >
                      {formatPct(h.change24hPct)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>

            {/* Recent On-Chain Activity */}
            {pulse.recentTrades.length > 0 && (
              <>
                <Text
                  style={{
                    color: '#94A3B8',
                    fontSize: 12,
                    fontWeight: '700',
                    letterSpacing: 0.6,
                    marginBottom: 8,
                  }}
                >
                  RECENT SOLANA ACTIVITY
                </Text>
                <View
                  style={{
                    backgroundColor: '#0D1524',
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: '#1E293B',
                    overflow: 'hidden',
                  }}
                >
                  {pulse.recentTrades.slice(0, 4).map((t, idx) => (
                    <Pressable
                      key={`${t.signature}-${idx}`}
                      onPress={() => void Linking.openURL(t.explorerUrl)}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingHorizontal: 14,
                        paddingVertical: 11,
                        borderBottomWidth: idx < Math.min(4, pulse.recentTrades.length) - 1 ? 1 : 0,
                        borderBottomColor: '#1E293B',
                      }}
                    >
                      <View>
                        <Text style={{ color: '#E2E8F0', fontSize: 12, fontWeight: '700' }}>
                          {t.kind} · {t.summary}
                        </Text>
                        <Text style={{ color: '#64748B', fontSize: 10, marginTop: 2 }}>
                          {new Date(t.timestamp).toLocaleString()}
                        </Text>
                      </View>
                      <Text style={{ color: '#14F195', fontSize: 11, fontWeight: '700' }}>
                        Explorer ↗
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </>
        ) : null}

        <CoinGeckoAttribution />
      </ScrollView>
    </SafeAreaView>
  )
}
