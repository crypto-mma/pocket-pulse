import Ionicons from '@expo/vector-icons/Ionicons'
import type { Account, SolanaClusterId } from '@wallet-ui/react-native-kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import * as Linking from 'expo-linking'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { formatError } from '@/features/wallet/util/format-error'
import { fetchExitQuoteApi, type ExitQuote } from '../api'
import { SKR_MINT } from '../config'
import { signExitSwap, waitForConfirmation } from '../exit-actions'

type Size = { kind: 'usd'; value: number } | { kind: 'share'; value: number }

const USD_SIZES: Size[] = [
  { kind: 'usd', value: 10 },
  { kind: 'usd', value: 25 },
  { kind: 'usd', value: 100 },
]
const SHARE_SIZES: Size[] = [
  { kind: 'share', value: 25 },
  { kind: 'share', value: 50 },
  { kind: 'share', value: 100 },
]

const VERDICT_STYLE: Record<ExitQuote['verdict'], { bg: string; border: string; fg: string; label: string }> = {
  fair: { bg: '#0B2E23', border: '#10B981', fg: '#6EE7B7', label: 'FAIR EXIT' },
  caution: { bg: '#2E250B', border: '#F59E0B', fg: '#FCD34D', label: 'COSTS YOU 2–5%' },
  costly: { bg: '#35121B', border: '#F43F5E', fg: '#FDA4AF', label: 'EXPENSIVE EXIT' },
  'no-reference': { bg: '#132034', border: '#3B82F6', fg: '#BFDBFE', label: 'UNCHECKED' },
}

function fmtUsd(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '—'
  if (n !== 0 && Math.abs(n) < 0.01) return `$${n.toPrecision(3)}`
  return `$${n.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
}

function sizeLabel(s: Size): string {
  return s.kind === 'usd' ? `$${s.value}` : s.value === 100 ? 'All' : `${s.value}%`
}

export function ExitToUsdcCard(props: {
  mint?: string
  symbol?: string
  account: Account | null | undefined
  cluster: { id: SolanaClusterId; label: string }
  connect: () => Promise<unknown>
  signTransactions: ReturnType<typeof useMobileWallet>['signTransactions']
  /** Opened from an alert: show the exit cost right away (notification → cost → sign). */
  autoQuote?: boolean
}) {
  const mint = props.mint || SKR_MINT
  const symbol = props.symbol || 'SKR'
  const isMainnet = props.cluster.id === 'solana:mainnet'
  const [size, setSize] = useState<Size>({ kind: 'usd', value: 25 })
  // Mainnet balance of this token for the connected wallet, learned from the first quote.
  const [holding, setHolding] = useState<number | null>(null)
  const [quote, setQuote] = useState<ExitQuote | null>(null)
  const [busy, setBusy] = useState<'quote' | 'sign' | 'confirm' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<{
    signature: string
    broadcasted: boolean
    explorerUrl: string
    status?: 'confirmed' | 'failed' | 'timeout'
  } | null>(null)

  const sizes = holding && holding > 0 ? SHARE_SIZES : USD_SIZES

  const getQuote = async (chosen: Size = size): Promise<ExitQuote | null> => {
    setBusy('quote')
    setError(null)
    setReceipt(null)
    try {
      const q = await fetchExitQuoteApi({
        mint,
        usd: chosen.kind === 'usd' ? chosen.value : undefined,
        amount: chosen.kind === 'share' && holding ? (holding * chosen.value) / 100 : undefined,
        user: props.account?.address.toString(),
      })
      setQuote(q)
      if (q.walletBalance !== null) setHolding(q.walletBalance)
      await Haptics.selectionAsync()
      return q
    } catch (err) {
      setQuote(null)
      setError(formatError(err))
      return null
    } finally {
      setBusy(null)
    }
  }

  const sign = async () => {
    if (!props.account) {
      try {
        await props.connect()
      } catch (err) {
        setError(`Wallet connection cancelled: ${formatError(err)}`)
      }
      return
    }
    let q = quote
    const stale =
      !q?.swapTransaction ||
      q.userPublicKey !== props.account.address.toString() ||
      Date.parse(q.expiresAt) < Date.now()
    if (stale) {
      // Jupiter transactions carry a recent blockhash: rebuild before asking the wallet.
      q = await getQuote()
      if (!q?.swapTransaction) return
    }
    const swapTransactionBase64 = q?.swapTransaction
    if (!swapTransactionBase64) return
    setBusy('sign')
    setError(null)
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
      const r = await signExitSwap({
        swapTransactionBase64,
        cluster: props.cluster.id,
        signTransactions: props.signTransactions,
      })
      setReceipt(r)
      if (r.broadcasted) {
        setBusy('confirm')
        const status = await waitForConfirmation(r.signature)
        setReceipt({ ...r, status })
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    } catch (err) {
      const msg = formatError(err)
      setError(/cancel|declin|reject/i.test(msg) ? 'Signing cancelled in wallet — nothing was sold.' : msg)
    } finally {
      setBusy(null)
    }
  }

  const autoQuoted = useRef(false)
  useEffect(() => {
    if (!props.autoQuote || autoQuoted.current) return
    autoQuoted.current = true
    void getQuote()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.autoQuote])

  const v = quote ? VERDICT_STYLE[quote.verdict] : null
  const needsRebuild =
    !quote?.swapTransaction || (props.account && quote.userPublicKey !== props.account.address.toString())
  const signLabel = !props.account
    ? 'Connect wallet to exit'
    : needsRebuild
      ? 'Build swap for my wallet'
      : quote?.verdict === 'costly'
        ? `Sell anyway (costs ${fmtUsd(quote.executionCostUsd)})`
        : isMainnet
          ? `Sign & send: ${symbol} → ~${fmtUsd(quote?.expectedUsdcOut ?? null)} USDC`
          : 'Sign swap via MWA (not broadcast)'

  return (
    <View
      style={{
        backgroundColor: '#0E1729',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#14F195',
        padding: 14,
        marginBottom: 14,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="exit-outline" size={18} color="#14F195" />
        <Text style={{ color: '#F8FAFC', fontSize: 16, fontWeight: '800' }}>Exit {symbol} to USDC</Text>
      </View>
      <Text style={{ color: '#94A3B8', fontSize: 11, marginTop: 4, marginBottom: 12 }}>
        Before you sign, see what selling costs you: the USDC a Jupiter route pays vs what the same {symbol} is worth at
        CoinGecko&apos;s market price.
      </Text>

      {holding !== null && (
        <Text style={{ color: '#CBD5E1', fontSize: 11, marginBottom: 8 }}>
          Your mainnet {symbol}: {holding.toLocaleString('en-US', { maximumFractionDigits: 4 })}
          {holding > 0 ? ' — size by share of your holding' : ' — none held, sizing in USD'}
        </Text>
      )}

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        {sizes.map((s) => {
          const active = s.kind === size.kind && s.value === size.value
          return (
            <Pressable
              key={`${s.kind}-${s.value}`}
              onPress={() => {
                setSize(s)
                setQuote(null)
                setReceipt(null)
              }}
              style={{
                flex: 1,
                backgroundColor: active ? '#14F195' : '#162235',
                borderRadius: 10,
                paddingVertical: 9,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: active ? '#04120B' : '#CBD5E1', fontSize: 13, fontWeight: '800' }}>
                {sizeLabel(s)}
              </Text>
            </Pressable>
          )
        })}
      </View>

      <Pressable
        onPress={() => void getQuote()}
        disabled={busy !== null}
        style={{
          backgroundColor: '#162235',
          borderWidth: 1,
          borderColor: '#334155',
          borderRadius: 12,
          paddingVertical: 11,
          alignItems: 'center',
          flexDirection: 'row',
          justifyContent: 'center',
          gap: 8,
          marginBottom: 10,
        }}
      >
        {busy === 'quote' ? (
          <ActivityIndicator size="small" color="#93C5FD" />
        ) : (
          <Ionicons name="pulse" size={15} color="#93C5FD" />
        )}
        <Text style={{ color: '#E2E8F0', fontSize: 13, fontWeight: '800' }}>
          Check exit cost ({sizeLabel(size)}
          {size.kind === 'usd' ? ` of ${symbol}` : ''})
        </Text>
      </Pressable>

      {quote && v && (
        <View
          style={{
            backgroundColor: v.bg,
            borderColor: v.border,
            borderWidth: 1,
            borderRadius: 12,
            padding: 12,
            marginBottom: 10,
          }}
        >
          <Text style={{ color: v.fg, fontSize: 11, fontWeight: '900', letterSpacing: 0.5 }}>{v.label}</Text>
          <Text style={{ color: '#F8FAFC', fontSize: 13, fontWeight: '700', marginTop: 4 }}>{quote.plainLanguage}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
            <View>
              <Text style={{ color: '#94A3B8', fontSize: 10 }}>Worth (CoinGecko)</Text>
              <Text style={{ color: '#F8FAFC', fontSize: 12, fontWeight: '700' }}>
                {fmtUsd(quote.valueAtReferenceUsd)}
              </Text>
            </View>
            <View>
              <Text style={{ color: '#94A3B8', fontSize: 10 }}>You receive</Text>
              <Text style={{ color: '#F8FAFC', fontSize: 12, fontWeight: '700' }}>{fmtUsd(quote.expectedUsdcOut)}</Text>
            </View>
            <View>
              <Text style={{ color: '#94A3B8', fontSize: 10 }}>Exit cost</Text>
              <Text style={{ color: '#F8FAFC', fontSize: 12, fontWeight: '700' }}>
                {quote.executionCostPct !== null
                  ? `${quote.executionCostPct.toFixed(2)}% · ${fmtUsd(quote.executionCostUsd)}`
                  : '—'}
              </Text>
            </View>
          </View>
          <Text style={{ color: '#94A3B8', fontSize: 10, marginTop: 8 }}>
            Sell {quote.amountIn.toLocaleString('en-US', { maximumFractionDigits: 4 })} {quote.symbol} · via{' '}
            {quote.routeLabels.join(' → ') || 'Jupiter'} · max slippage {(quote.slippageBps / 100).toFixed(1)}% · min{' '}
            {fmtUsd(quote.minUsdcOut)}
          </Text>
          {quote.simulation && (
            <Text style={{ color: quote.simulation.ok ? '#6EE7B7' : '#FCD34D', fontSize: 11, marginTop: 6 }}>
              {quote.simulation.ok ? '✓ ' : '! '}
              {quote.simulation.message}
            </Text>
          )}
          <Text style={{ color: '#64748B', fontSize: 10, marginTop: 4 }}>
            Price: Data by CoinGecko API
            {quote.referenceKind === 'coingecko-onchain' ? ' (onchain)' : ' (market)'} · Route: Jupiter, Solana mainnet
          </Text>
        </View>
      )}

      {quote && (
        <Pressable
          onPress={() => void sign()}
          disabled={busy !== null}
          style={{
            backgroundColor: quote.verdict === 'costly' ? '#3F1D24' : '#14F195',
            borderWidth: quote.verdict === 'costly' ? 1 : 0,
            borderColor: '#F43F5E',
            borderRadius: 12,
            paddingVertical: 13,
            alignItems: 'center',
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          {busy === 'sign' || busy === 'confirm' ? (
            <ActivityIndicator size="small" color="#04120B" />
          ) : (
            <Ionicons name="swap-horizontal" size={16} color={quote.verdict === 'costly' ? '#FDA4AF' : '#04120B'} />
          )}
          <Text
            style={{
              color: quote.verdict === 'costly' ? '#FDA4AF' : '#04120B',
              fontSize: 13,
              fontWeight: '800',
            }}
          >
            {busy === 'confirm' ? 'Waiting for confirmation…' : signLabel}
          </Text>
        </Pressable>
      )}

      {!isMainnet && quote && (
        <Text style={{ color: '#64748B', fontSize: 10, marginTop: 6 }}>
          Jupiter routes exist on mainnet only. On {props.cluster.label} your wallet signs the real swap but PocketPulse
          does not send it. Switch to Mainnet in Settings to sell for real.
        </Text>
      )}

      {error && <Text style={{ color: '#FDA4AF', fontSize: 11, marginTop: 8 }}>{error}</Text>}

      {receipt && (
        <View
          style={{
            backgroundColor: receipt.status === 'failed' ? '#35121B' : '#0B2E23',
            borderColor: receipt.status === 'failed' ? '#F43F5E' : '#14F195',
            borderWidth: 1,
            borderRadius: 12,
            padding: 12,
            marginTop: 10,
          }}
        >
          <Text style={{ color: receipt.status === 'failed' ? '#FDA4AF' : '#14F195', fontSize: 13, fontWeight: '800' }}>
            {!receipt.broadcasted
              ? '✓ Swap signed by your wallet (not sent)'
              : receipt.status === 'confirmed'
                ? '✓ Exit confirmed on Solana mainnet'
                : receipt.status === 'failed'
                  ? '✗ Exit landed but failed on-chain'
                  : 'Exit sent — confirming…'}
          </Text>
          <Text style={{ color: '#D1FAE5', fontSize: 11, marginTop: 4 }} selectable>
            Signature: {receipt.signature.slice(0, 16)}…{receipt.signature.slice(-8)}
          </Text>
          {receipt.broadcasted && (
            <Pressable onPress={() => void Linking.openURL(receipt.explorerUrl)} style={{ marginTop: 8 }}>
              <Text style={{ color: '#93C5FD', fontSize: 12, fontWeight: '800' }}>View on Solscan ↗</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  )
}
