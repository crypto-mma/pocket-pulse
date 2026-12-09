import {
  getBase64Decoder,
  getBase64Encoder,
  getSignatureFromTransaction,
  getTransactionCodec,
  getTransactionDecoder,
} from '@solana/kit'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

const MAINNET_RPC = 'https://api.mainnet-beta.solana.com'

/**
 * Sign the Jupiter swap (a mainnet v0 transaction) through Mobile Wallet Adapter.
 * Broadcasts only when the app is on mainnet; on devnet/testnet the wallet still signs
 * the real route so the flow is verifiable without moving funds.
 */
export async function signExitSwap(params: {
  swapTransactionBase64: string
  cluster: SolanaClusterId
  signTransactions: ReturnType<typeof useMobileWallet>['signTransactions']
}): Promise<{ signature: string; broadcasted: boolean; explorerUrl: string }> {
  const bytes = getBase64Encoder().encode(params.swapTransactionBase64)
  const unsigned = getTransactionDecoder().decode(bytes)
  const signedResult = await params.signTransactions(unsigned)
  const codec = getTransactionCodec()
  const signedBytes = codec.encode(signedResult)
  const signedTx = codec.decode(signedBytes)
  const signature = getSignatureFromTransaction(signedTx)
  if (!signature) {
    throw new Error('Wallet returned the swap without a signature.')
  }

  const explorerUrl = `https://solscan.io/tx/${signature}`
  if (params.cluster !== 'solana:mainnet') {
    return { signature, broadcasted: false, explorerUrl }
  }

  const sent = await mainnetRpc<string>('sendTransaction', [
    getBase64Decoder().decode(signedBytes),
    { encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 3 },
  ])
  if (!sent.result) {
    const msg = sent.error ?? 'unknown error'
    throw new Error(
      /blockhash/i.test(msg)
        ? 'The quote expired before it was signed. Check the exit price again and sign within 30 seconds.'
        : `Swap signed but rejected by mainnet: ${msg}`,
    )
  }
  return { signature: sent.result, broadcasted: true, explorerUrl: `https://solscan.io/tx/${sent.result}` }
}

async function mainnetRpc<T>(method: string, params: unknown[]): Promise<{ result: T | null; error: string | null }> {
  const res = await fetch(MAINNET_RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
  const json = (await res.json()) as { result?: T; error?: { message?: string } }
  return { result: json.result ?? null, error: json.error?.message ?? (res.ok ? null : `HTTP ${res.status}`) }
}

/** Poll until the swap is confirmed (or fails) so the receipt reflects what landed, not what was sent. */
export async function waitForConfirmation(
  signature: string,
  timeoutMs = 45_000,
): Promise<'confirmed' | 'failed' | 'timeout'> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const { result } = await mainnetRpc<{
      value: ({ confirmationStatus?: string; err?: unknown } | null)[]
    }>('getSignatureStatuses', [[signature]])
    const st = result?.value?.[0]
    if (st?.err) return 'failed'
    if (st?.confirmationStatus === 'confirmed' || st?.confirmationStatus === 'finalized') return 'confirmed'
    await new Promise((r) => setTimeout(r, 2_000))
  }
  return 'timeout'
}
