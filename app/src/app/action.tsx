import Ionicons from '@expo/vector-icons/Ionicons'
import { useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import * as Linking from 'expo-linking'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { fetchSkrOverviewApi, resolveSkrDomainApi } from '@/features/pocketpulse/api'
import { shortAddr } from '@/features/pocketpulse/config'
import {
  buildProfitLockMemo,
  executeDevnetAirdrop,
  executeProfitLockSignOnly,
  executeProfitLockTransaction,
  executeSiwsAndVerifySgt,
} from '@/features/pocketpulse/solana-actions'
import { loadSgtStatus } from '@/features/pocketpulse/storage'
import type { VerifySgtResponse } from '@/features/pocketpulse/types'
import { CoinGeckoAttribution } from '@/features/pocketpulse/ui/coingecko-attribution'
import { ExitToUsdcCard } from '@/features/pocketpulse/ui/exit-to-usdc-card'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { formatError } from '@/features/wallet/util/format-error'

export default function ActionScreen() {
  const params = useLocalSearchParams<{
    mint?: string
    symbol?: string
    priceUsd?: string
    trigger?: string
  }>()
  const queryClient = useQueryClient()
  const { account, client, connect, getTransactionSigner, signMessages, signTransactions } =
    useMobileWallet()
  const { cluster } = useAppCluster()

  const [symbol, setSymbol] = useState<string>(params.symbol || 'SKR')
  const [livePriceUsd, setLivePriceUsd] = useState<number | null>(
    params.priceUsd ? Number(params.priceUsd) : null,
  )
  const [recipientInput, setRecipientInput] = useState<string>('')
  const [resolvedRecipient, setResolvedRecipient] = useState<string | null>(null)
  const [solAmountText, setSolAmountText] = useState<string>('0.005')
  const [sgtResult, setSgtResult] = useState<VerifySgtResponse | null>(null)

  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [txReceipt, setTxReceipt] = useState<{
    signature: string
    memo: string
    explorerUrl: string
    broadcasted: boolean
  } | null>(null)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null)

  const balanceQuery = useGetBalance(account?.address)
  const devnetSol =
    account && balanceQuery.data?.value !== undefined
      ? Number(balanceQuery.data.value) / 1_000_000_000
      : null

  useEffect(() => {
    void loadSgtStatus().then((st) => setSgtResult(st))
    if (!params.priceUsd) {
      void fetchSkrOverviewApi()
        .then((skr) => setLivePriceUsd(skr.priceUsd))
        .catch(() => {})
    }
  }, [params.priceUsd])

  useEffect(() => {
    if (params.symbol) setSymbol(params.symbol)
    if (params.priceUsd && Number.isFinite(Number(params.priceUsd))) {
      setLivePriceUsd(Number(params.priceUsd))
    }
  }, [params.symbol, params.priceUsd])

  useEffect(() => {
    if (account && !recipientInput) {
      setRecipientInput(account.address.toString())
    }
  }, [account, recipientInput])

  const handleConnect = async () => {
    setBusyAction('connect')
    setBanner(null)
    try {
      await connect()
      setBanner({ kind: 'ok', text: 'Connected via Mobile Wallet Adapter.' })
    } catch (err) {
      setBanner({
        kind: 'info',
        text: `Wallet connection cancelled or failed: ${formatError(err)}`,
      })
    } finally {
      setBusyAction(null)
    }
  }

  const handleAirdrop = async () => {
    if (!account) return
    setBusyAction('airdrop')
    setBanner(null)
    try {
      const sig = await executeDevnetAirdrop(cluster.url, account.address)
      await queryClient.invalidateQueries({ queryKey: ['get-balance'] })
      setBanner({
        kind: 'ok',
        text: `Devnet 1 SOL Airdrop requested (${shortAddr(sig, 6)}).`,
      })
    } catch (err) {
      setBanner({
        kind: 'err',
        text: `Devnet airdrop rate-limited (${formatError(err)}). You can also top up via faucet.solana.com.`,
      })
    } finally {
      setBusyAction(null)
    }
  }

  const handleSiwsVerify = async () => {
    if (!account) {
      setBanner({ kind: 'info', text: 'Connect an MWA wallet first.' })
      return
    }
    setBusyAction('siws')
    setBanner(null)
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
      const res = await executeSiwsAndVerifySgt({
        account,
        cluster: cluster.id,
        signMessages,
      })
      setSgtResult(res.verification)
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setBanner({
        kind: 'ok',
        text: `SIWS Ed25519 signature verified by server! Status: ${res.verification.label} (${res.verification.guardrailSlotLimit} guardrail slots).`,
      })
    } catch (err) {
      const msg = formatError(err)
      setBanner({
        kind: msg.toLowerCase().includes('cancel') || msg.toLowerCase().includes('declin') ? 'info' : 'err',
        text: `SIWS cancelled or failed — ready to retry (${msg}).`,
      })
    } finally {
      setBusyAction(null)
    }
  }

  const handleResolveRecipient = async (): Promise<string | null> => {
    const raw = recipientInput.trim()
    if (!raw) return account?.address.toString() ?? null
    if (!raw.toLowerCase().endsWith('.skr')) {
      setResolvedRecipient(raw)
      return raw
    }
    setBusyAction('resolve')
    setBanner(null)
    try {
      const res = await resolveSkrDomainApi(raw)
      if (!res.resolved || !res.owner) {
        setBanner({ kind: 'err', text: `Domain "${raw}" is not registered on Solana.` })
        setResolvedRecipient(null)
        return null
      }
      setResolvedRecipient(res.owner)
      setBanner({
        kind: 'ok',
        text: `Resolved ${res.domain} → ${shortAddr(res.owner, 6)}`,
      })
      return res.owner
    } catch (err) {
      setBanner({ kind: 'err', text: formatError(err) })
      return null
    } finally {
      setBusyAction(null)
    }
  }

  const handleExecuteTx = async (memoOnly: boolean) => {
    if (!account) {
      setBanner({ kind: 'info', text: 'Connect an MWA wallet first.' })
      return
    }
    setBanner(null)
    setTxReceipt(null)

    let targetAddr = account.address.toString()
    if (!memoOnly) {
      const resolved = await handleResolveRecipient()
      if (!resolved) return
      targetAddr = resolved
    }

    const solAmount = memoOnly ? 0 : Number(solAmountText)
    if (!memoOnly && (!Number.isFinite(solAmount) || solAmount <= 0)) {
      setBanner({ kind: 'err', text: 'Enter a valid SOL amount (e.g. 0.005).' })
      return
    }

    setBusyAction(memoOnly ? 'memo' : 'profit-lock')
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
      const receipt = await executeProfitLockTransaction({
        account,
        client,
        cluster: cluster.id,
        recipientAddress: targetAddr,
        solAmount,
        symbol,
        priceUsd: livePriceUsd,
        memoOnly,
        getTransactionSigner,
      })
      setTxReceipt({ ...receipt, broadcasted: true })
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      await queryClient.invalidateQueries({ queryKey: ['get-balance'] })
      setBanner({
        kind: 'ok',
        text: memoOnly
          ? 'Memo check-in confirmed on-chain via MWA.'
          : `Vault transfer (${solAmount} SOL + CoinGecko memo) confirmed on ${cluster.label}.`,
      })
    } catch (err) {
      const msg = formatError(err)
      const isCancel =
        msg.toLowerCase().includes('cancel') ||
        msg.toLowerCase().includes('declin') ||
        msg.toLowerCase().includes('reject')
      setBanner({
        kind: isCancel ? 'info' : 'err',
        text: isCancel
          ? 'Signing cancelled in wallet — no funds moved. Ready to retry.'
          : msg,
      })
    } finally {
      setBusyAction(null)
    }
  }

  const handleSignOnlyTx = async () => {
    if (!account) {
      setBanner({ kind: 'info', text: 'Connect an MWA wallet first.' })
      return
    }
    setBanner(null)
    setTxReceipt(null)
    setBusyAction('sign-only')
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
      const receipt = await executeProfitLockSignOnly({
        account,
        client,
        cluster: cluster.id,
        symbol,
        priceUsd: livePriceUsd,
        signTransactions,
      })
      setTxReceipt({ ...receipt, broadcasted: false })
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setBanner({
        kind: 'ok',
        text: 'Memo transaction signed by your wallet (not sent). Fund devnet SOL to broadcast.',
      })
    } catch (err) {
      const msg = formatError(err)
      const isCancel =
        msg.toLowerCase().includes('cancel') ||
        msg.toLowerCase().includes('declin') ||
        msg.toLowerCase().includes('reject')
      setBanner({
        kind: isCancel ? 'info' : 'err',
        text: isCancel
          ? 'Transaction signing cancelled in wallet — ready to retry.'
          : msg,
      })
    } finally {
      setBusyAction(null)
    }
  }

  const memoPreview = buildProfitLockMemo({
    mode: 'ProfitLock',
    symbol,
    priceUsd: livePriceUsd,
  })

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#070B14' }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <View style={{ marginBottom: 10 }}>
          <Text style={{ color: '#F8FAFC', fontSize: 22, fontWeight: '800' }}>
            Act on the alert
          </Text>
          <Text style={{ color: '#64748B', fontSize: 12, marginTop: 2 }}>
            Exit to USDC · Verify wallet & Seeker SGT · Vault transfer
          </Text>
        </View>

        <CoinGeckoAttribution compact />

        {params.trigger && (
          <View
            style={{
              backgroundColor: '#112E24',
              borderColor: '#14F195',
              borderWidth: 1,
              borderRadius: 12,
              padding: 10,
              marginBottom: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Ionicons name="notifications" size={16} color="#14F195" />
            <Text style={{ color: '#D1FAE5', fontSize: 12, flex: 1 }}>
              Triggered from alert: {params.trigger}
            </Text>
          </View>
        )}

        {banner && (
          <View
            style={{
              backgroundColor:
                banner.kind === 'ok'
                  ? '#0B2E23'
                  : banner.kind === 'err'
                    ? '#35121B'
                    : '#132034',
              borderColor:
                banner.kind === 'ok'
                  ? '#10B981'
                  : banner.kind === 'err'
                    ? '#F43F5E'
                    : '#3B82F6',
              borderWidth: 1,
              borderRadius: 12,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <Text style={{ color: '#F1F5F9', fontSize: 12 }}>{banner.text}</Text>
          </View>
        )}

        {/* keyed by mint: a token arriving from a notification starts with a fresh quote */}
        <ExitToUsdcCard
          key={params.mint ?? 'default'}
          mint={params.mint}
          symbol={params.symbol}
          account={account}
          cluster={cluster}
          connect={connect}
          signTransactions={signTransactions}
          autoQuote={Boolean(params.trigger && params.mint)}
        />

        {/* Wallet Connection & Balance Card */}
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
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Text style={{ color: '#94A3B8', fontSize: 11, fontWeight: '700' }}>
                ACTIVE WALLET ({cluster.label.toUpperCase()})
              </Text>
              <Text style={{ color: '#F8FAFC', fontSize: 15, fontWeight: '800', marginTop: 2 }}>
                {account ? shortAddr(account.address.toString(), 6) : 'Not Connected'}
              </Text>
              {account && (
                <Text style={{ color: '#14F195', fontSize: 12, fontWeight: '700', marginTop: 2 }}>
                  Balance: {devnetSol !== null ? `${devnetSol.toFixed(4)} SOL` : '…'}
                </Text>
              )}
            </View>

            {!account ? (
              <Pressable
                onPress={() => void handleConnect()}
                disabled={busyAction !== null}
                style={{
                  backgroundColor: '#14F195',
                  borderRadius: 10,
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                }}
              >
                <Text style={{ color: '#04120B', fontSize: 12, fontWeight: '800' }}>
                  Connect MWA
                </Text>
              </Pressable>
            ) : cluster.id === 'solana:devnet' ? (
              <Pressable
                onPress={() => void handleAirdrop()}
                disabled={busyAction !== null}
                style={{
                  backgroundColor: '#172554',
                  borderWidth: 1,
                  borderColor: '#3B82F6',
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                <Text style={{ color: '#BFDBFE', fontSize: 11, fontWeight: '700' }}>
                  {busyAction === 'airdrop' ? 'Airdropping…' : '+ 1 Devnet SOL'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Action A: SIWS Verify + Server SGT Check */}
        <View
          style={{
            backgroundColor: '#131126',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#4C1D95',
            padding: 14,
            marginBottom: 14,
          }}
        >
          <Text style={{ color: '#F8FAFC', fontSize: 15, fontWeight: '800' }}>
            Verify wallet & Seeker Genesis Token
          </Text>
          <Text style={{ color: '#A78BFA', fontSize: 11, marginTop: 3, marginBottom: 10 }}>
            Sign-In With Solana via MWA. The proxy verifies the Ed25519 signature and checks the
            Seeker Genesis Token on mainnet. SGT holders get 10 alert slots instead of 3.
          </Text>

          <Pressable
            onPress={() => void handleSiwsVerify()}
            disabled={!account || busyAction !== null}
            style={{
              backgroundColor: account ? '#7C3AED' : '#1E293B',
              borderRadius: 12,
              paddingVertical: 12,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            {busyAction === 'siws' ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="finger-print" size={16} color="#FFFFFF" />
            )}
            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>
              Verify Wallet & Seeker Status (SIWS)
            </Text>
          </Pressable>

          {sgtResult && (
            <View
              style={{
                marginTop: 10,
                backgroundColor: '#0B1220',
                borderRadius: 10,
                padding: 10,
                borderWidth: 1,
                borderColor: '#312E81',
              }}
            >
              <Text style={{ color: '#14F195', fontSize: 12, fontWeight: '800' }}>
                ✓ {sgtResult.label}
              </Text>
              <Text style={{ color: '#CBD5E1', fontSize: 11, marginTop: 2 }}>
                Ed25519 Valid: {String(sgtResult.signatureValid)} · SGT Held:{' '}
                {sgtResult.hasSgt ? `Yes (${sgtResult.sgtCount})` : 'No'} · Slots:{' '}
                {sgtResult.guardrailSlotLimit}
              </Text>
              {sgtResult.primarySkrDomain && (
                <Text style={{ color: '#C084FC', fontSize: 11, marginTop: 2 }}>
                  Primary .skr: {sgtResult.primarySkrDomain}
                </Text>
              )}
            </View>
          )}
        </View>

        {/* Action B: Profit-Lock SOL Transfer + On-Chain CoinGecko Memo */}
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
          <Text style={{ color: '#F8FAFC', fontSize: 15, fontWeight: '800' }}>
            Move SOL to your vault + CoinGecko memo
          </Text>
          <Text style={{ color: '#94A3B8', fontSize: 11, marginTop: 3, marginBottom: 12 }}>
            Sends SOL to your own cold wallet or .skr domain and writes the CoinGecko price you acted
            on into the Solana Memo program, so the decision is on-chain. Works on devnet.
          </Text>

          <Text style={{ color: '#CBD5E1', fontSize: 11, fontWeight: '700', marginBottom: 4 }}>
            Vault Destination (Solana Address or .skr Domain)
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            <TextInput
              value={recipientInput}
              onChangeText={(t) => {
                setRecipientInput(t)
                setResolvedRecipient(null)
              }}
              placeholder="Your vault address or name.skr"
              placeholderTextColor="#64748B"
              autoCapitalize="none"
              autoCorrect={false}
              style={{
                flex: 1,
                backgroundColor: '#070B14',
                borderWidth: 1,
                borderColor: '#1E293B',
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 9,
                color: '#F8FAFC',
                fontSize: 12,
              }}
            />
            <Pressable
              onPress={() => void handleResolveRecipient()}
              style={{
                backgroundColor: '#1E293B',
                borderRadius: 10,
                paddingHorizontal: 10,
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#C084FC', fontSize: 11, fontWeight: '800' }}>Resolve</Text>
            </Pressable>
          </View>

          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            {account && (
              <Pressable
                onPress={() => {
                  setRecipientInput(account.address.toString())
                  setResolvedRecipient(account.address.toString())
                }}
                style={{
                  backgroundColor: '#162235',
                  borderRadius: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                }}
              >
                <Text style={{ color: '#93C5FD', fontSize: 11, fontWeight: '700' }}>
                  Use Self Vault
                </Text>
              </Pressable>
            )}
          </View>

          {resolvedRecipient && (
            <Text style={{ color: '#34D399', fontSize: 11, marginBottom: 8 }}>
              Resolved Vault: {shortAddr(resolvedRecipient, 8)}
            </Text>
          )}

          <Text style={{ color: '#CBD5E1', fontSize: 11, fontWeight: '700', marginBottom: 4 }}>
            Amount (SOL)
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
            <TextInput
              value={solAmountText}
              onChangeText={setSolAmountText}
              keyboardType="decimal-pad"
              style={{
                flex: 1,
                backgroundColor: '#070B14',
                borderWidth: 1,
                borderColor: '#1E293B',
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 8,
                color: '#F8FAFC',
                fontSize: 13,
                fontWeight: '700',
              }}
            />
            {['0.005', '0.01', '0.05'].map((amt) => (
              <Pressable
                key={amt}
                onPress={() => setSolAmountText(amt)}
                style={{
                  backgroundColor: solAmountText === amt ? '#14F195' : '#162235',
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    color: solAmountText === amt ? '#04120B' : '#CBD5E1',
                    fontSize: 11,
                    fontWeight: '800',
                  }}
                >
                  {amt}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Memo Preview */}
          <View
            style={{
              backgroundColor: '#070B14',
              borderRadius: 10,
              borderWidth: 1,
              borderColor: '#1E293B',
              padding: 10,
              marginBottom: 12,
            }}
          >
            <Text style={{ color: '#64748B', fontSize: 10, fontWeight: '700' }}>
              ON-CHAIN MEMO PAYLOAD (MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr)
            </Text>
            <Text style={{ color: '#A3E635', fontSize: 11, marginTop: 4 }}>{memoPreview}</Text>
          </View>

          <Pressable
            onPress={() => void handleExecuteTx(false)}
            disabled={!account || busyAction !== null}
            style={{
              backgroundColor: account ? '#14F195' : '#1E293B',
              borderRadius: 12,
              paddingVertical: 14,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 8,
              marginBottom: 10,
            }}
          >
            {busyAction === 'profit-lock' ? (
              <ActivityIndicator size="small" color="#04120B" />
            ) : (
              <Ionicons name="lock-closed" size={16} color={account ? '#04120B' : '#64748B'} />
            )}
            <Text
              style={{
                color: account ? '#04120B' : '#64748B',
                fontSize: 14,
                fontWeight: '800',
              }}
            >
              Sign & send vault transfer via MWA
            </Text>
          </Pressable>

          {/* Action C: Zero-Spend Guardrail Check-In (Memo-Only) */}
          <Pressable
            onPress={() => void handleExecuteTx(true)}
            disabled={!account || busyAction !== null}
            style={{
              backgroundColor: '#162235',
              borderRadius: 12,
              borderWidth: 1,
              borderColor: '#334155',
              paddingVertical: 11,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 6,
              marginBottom: 8,
            }}
          >
            {busyAction === 'memo' ? (
              <ActivityIndicator size="small" color="#93C5FD" />
            ) : (
              <Ionicons name="checkmark-done" size={15} color="#93C5FD" />
            )}
            <Text style={{ color: '#CBD5E1', fontSize: 12, fontWeight: '700' }}>
              Memo-only check-in (fee only)
            </Text>
          </Pressable>

          {/* Action D: Sign Compiled v0 Tx via MWA (Works even at 0.0000 SOL!) */}
          <Pressable
            onPress={() => void handleSignOnlyTx()}
            disabled={!account || busyAction !== null}
            style={{
              backgroundColor: '#131C30',
              borderRadius: 12,
              borderWidth: 1,
              borderColor: '#475569',
              paddingVertical: 11,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            {busyAction === 'sign-only' ? (
              <ActivityIndicator size="small" color="#E9D5FF" />
            ) : (
              <Ionicons name="create-outline" size={15} color="#E9D5FF" />
            )}
            <Text style={{ color: '#E2E8F0', fontSize: 12, fontWeight: '700' }}>
              Sign memo tx without sending (0 SOL wallet)
            </Text>
          </Pressable>
        </View>

        {/* On-Chain Confirmation Receipt */}
        {txReceipt && (
          <View
            style={{
              backgroundColor: '#0B2E23',
              borderRadius: 16,
              borderWidth: 1,
              borderColor: '#14F195',
              padding: 14,
              marginBottom: 14,
            }}
          >
            <Text style={{ color: '#14F195', fontSize: 14, fontWeight: '800' }}>
              {txReceipt.broadcasted
                ? '✓ Transaction Confirmed On-Chain!'
                : '✓ Compiled Solana v0 Tx Signed via MWA!'}
            </Text>
            <Text style={{ color: '#D1FAE5', fontSize: 11, marginTop: 4 }}>
              Signature: {shortAddr(txReceipt.signature, 10)}
            </Text>
            <Text style={{ color: '#A7F3D0', fontSize: 11, marginTop: 2 }}>
              Memo: {txReceipt.memo}
            </Text>
            {txReceipt.broadcasted ? (
              <Pressable
                onPress={() => void Linking.openURL(txReceipt.explorerUrl)}
                style={{
                  marginTop: 10,
                  backgroundColor: '#14F195',
                  borderRadius: 10,
                  paddingVertical: 10,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#04120B', fontSize: 12, fontWeight: '800' }}>
                  View on Solana Explorer ({cluster.label}) ↗
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => void Linking.openURL('https://faucet.solana.com')}
                style={{
                  marginTop: 10,
                  backgroundColor: '#172554',
                  borderWidth: 1,
                  borderColor: '#3B82F6',
                  borderRadius: 10,
                  paddingVertical: 10,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#BFDBFE', fontSize: 12, fontWeight: '800' }}>
                  Top Up Devnet SOL at faucet.solana.com to Broadcast ↗
                </Text>
              </Pressable>
            )}
          </View>
        )}

        <CoinGeckoAttribution />
      </ScrollView>
    </SafeAreaView>
  )
}
