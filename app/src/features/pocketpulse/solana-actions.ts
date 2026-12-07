import { getAddMemoInstruction } from '@solana-program/memo'
import { getTransferSolInstruction } from '@solana-program/system'
import {
  address,
  appendTransactionMessageInstruction,
  assertIsFullySignedTransaction,
  assertIsTransactionMessageWithSingleSendingSigner,
  assertIsTransactionWithBlockhashLifetime,
  assertIsTransactionWithinSizeLimit,
  compileTransaction,
  compileTransactionMessage,
  createTransactionMessage,
  getBase58Decoder,
  getBase64Decoder,
  getCompiledTransactionMessageEncoder,
  getSignatureFromTransaction,
  getTransactionCodec,
  lamports,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signAndSendTransactionMessageWithSigners,
  type Address,
  type TransactionMessageBytesBase64,
  type TransactionSendingSigner,
} from '@solana/kit'
import type { Account, SolanaClusterId } from '@wallet-ui/react-native-kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { assertCanPayTransactionFee } from '@/features/wallet/util/assert-can-pay-transaction-fee'
import { verifySgtApi } from './api'
import { saveSgtStatus } from './storage'
import type { VerifySgtResponse } from './types'

type MobileWalletClient = ReturnType<typeof useMobileWallet>['client']

export function buildProfitLockMemo(params: {
  mode: 'ProfitLock' | 'GuardrailCheckIn'
  symbol: string
  priceUsd: number | null
}): string {
  const sym = (params.symbol || 'SOL').toUpperCase().replace(/[^A-Z0-9_-]/g, '')
  const priceStr =
    params.priceUsd !== null && Number.isFinite(params.priceUsd)
      ? params.priceUsd >= 1
        ? params.priceUsd.toFixed(2)
        : params.priceUsd.toFixed(6)
      : 'LIVE'
  const utcIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  return `PocketPulse|${params.mode}|${sym}|$${priceStr}|${utcIso}|via-CoinGecko`
}

export function getExplorerTxUrl(signature: string, cluster: SolanaClusterId): string {
  if (cluster === 'solana:devnet') {
    return `https://explorer.solana.com/tx/${signature}?cluster=devnet`
  }
  if (cluster === 'solana:testnet') {
    return `https://explorer.solana.com/tx/${signature}?cluster=testnet`
  }
  return `https://explorer.solana.com/tx/${signature}`
}

export async function executeProfitLockTransaction(params: {
  account: Account
  client: MobileWalletClient
  cluster: SolanaClusterId
  recipientAddress: string
  solAmount: number
  symbol: string
  priceUsd: number | null
  memoOnly?: boolean
  getTransactionSigner: (addr: Address, minContextSlot: bigint) => TransactionSendingSigner
}): Promise<{
  signature: string
  memo: string
  explorerUrl: string
}> {
  const {
    context: { slot: minContextSlot },
    value: latestBlockhash,
  } = await params.client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()

  const transactionSigner = params.getTransactionSigner(params.account.address, minContextSlot)
  const isMemoOnly = Boolean(params.memoOnly || params.solAmount <= 0)
  const memo = buildProfitLockMemo({
    mode: isMemoOnly ? 'GuardrailCheckIn' : 'ProfitLock',
    symbol: params.symbol,
    priceUsd: params.priceUsd,
  })

  const lamportAmount = BigInt(Math.round(Math.max(0, params.solAmount) * 1_000_000_000))

  const baseMessage = pipe(
    createTransactionMessage({ version: 0 }),
    (tx) => setTransactionMessageFeePayerSigner(transactionSigner, tx),
    (tx) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, tx),
  )

  const messageWithTransfer =
    !isMemoOnly && lamportAmount > 0n
      ? appendTransactionMessageInstruction(
          getTransferSolInstruction({
            source: transactionSigner,
            destination: address(params.recipientAddress),
            amount: lamports(lamportAmount),
          }),
          baseMessage,
        )
      : baseMessage

  const finalMessage = appendTransactionMessageInstruction(
    getAddMemoInstruction({ memo }),
    messageWithTransfer,
  )

  assertIsTransactionMessageWithSingleSendingSigner(finalMessage)

  const encodedMessage = getCompiledTransactionMessageEncoder().encode(
    compileTransactionMessage(finalMessage),
  )
  const [{ value: balance }, { value: fee }] = await Promise.all([
    params.client.rpc.getBalance(transactionSigner.address, { commitment: 'confirmed' }).send(),
    params.client.rpc
      .getFeeForMessage(
        getBase64Decoder().decode(encodedMessage) as TransactionMessageBytesBase64,
        { commitment: 'confirmed' },
      )
      .send(),
  ])

  const requiredTotal = lamports((fee ?? 5000n) + (isMemoOnly ? 0n : lamportAmount))
  assertCanPayTransactionFee({ balance, fee: requiredTotal })

  const signatureBytes = await signAndSendTransactionMessageWithSigners(finalMessage)
  const signature = getBase58Decoder().decode(signatureBytes)

  if (!signature) {
    throw new Error('Transaction submitted but no signature was returned by the wallet.')
  }

  return {
    signature,
    memo,
    explorerUrl: getExplorerTxUrl(signature, params.cluster),
  }
}

export async function executeProfitLockSignOnly(params: {
  account: Account
  client: MobileWalletClient
  cluster: SolanaClusterId
  symbol: string
  priceUsd: number | null
  signTransactions: ReturnType<typeof useMobileWallet>['signTransactions']
}): Promise<{
  signature: string
  memo: string
  explorerUrl: string
}> {
  const { value: latestBlockhash } = await params.client.rpc
    .getLatestBlockhash({ commitment: 'confirmed' })
    .send()

  const feePayer = address(params.account.address)
  const memo = buildProfitLockMemo({
    mode: 'GuardrailCheckIn',
    symbol: params.symbol,
    priceUsd: params.priceUsd,
  })

  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (tx) => setTransactionMessageFeePayer(feePayer, tx),
    (tx) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, tx),
    (tx) => appendTransactionMessageInstruction(getAddMemoInstruction({ memo }), tx),
  )

  const transaction = compileTransaction(message)
  const signedResult = await params.signTransactions(transaction)
  const codec = getTransactionCodec()
  const signedTx = Object.freeze({
    ...codec.decode(codec.encode(signedResult)),
    lifetimeConstraint: transaction.lifetimeConstraint,
  })

  assertIsFullySignedTransaction(signedTx)
  assertIsTransactionWithinSizeLimit(signedTx)
  assertIsTransactionWithBlockhashLifetime(signedTx)

  const signature = getSignatureFromTransaction(signedTx)
  if (!signature) {
    throw new Error('Transaction signed but no signature was returned by the wallet.')
  }

  return {
    signature,
    memo,
    explorerUrl: getExplorerTxUrl(signature, params.cluster),
  }
}

export async function executeDevnetAirdrop(
  rpcUrl: string,
  walletAddress: Address,
): Promise<string> {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'requestAirdrop',
      params: [walletAddress.toString(), 1_000_000_000],
    }),
  })
  const json = (await res.json()) as { result?: string; error?: { message?: string } }
  if (json.error || !json.result) {
    throw new Error(json.error?.message || `HTTP ${res.status}`)
  }
  return json.result
}

export async function executeSiwsAndVerifySgt(params: {
  account: Account
  cluster: SolanaClusterId
  signMessages: (message: Uint8Array) => Promise<Uint8Array>
}): Promise<{
  message: string
  signatureBase64: string
  verification: VerifySgtResponse
}> {
  const nonce = Math.random().toString(36).slice(2, 10)
  const issuedAt = new Date().toISOString()
  const message = [
    'PocketPulse wants you to sign in with your Solana account:',
    params.account.address.toString(),
    '',
    'Verify wallet ownership & Seeker Genesis Token (SGT) guardrail tier.',
    `URI: https://pocketpulse-api.vercel.app`,
    `Chain: ${params.cluster}`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
  ].join('\n')

  const signedPayload = await params.signMessages(new TextEncoder().encode(message))
  if (!signedPayload) {
    throw new Error('Wallet did not return a signature payload.')
  }

  const signatureBase64 = getBase64Decoder().decode(signedPayload)
  const verification = await verifySgtApi({
    address: params.account.address.toString(),
    message,
    signature: signatureBase64,
    encoding: 'base64',
  })

  await saveSgtStatus(verification)
  return {
    message,
    signatureBase64,
    verification,
  }
}
