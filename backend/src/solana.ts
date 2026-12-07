import { ed25519 } from '@noble/curves/ed25519'
import { getPrimarySkrDomain, resolveSkrDomain } from '@solana-mobile/skr-domain'
import { getSeekerGenesisTokens } from '@solana-mobile/skr-genesis-token'
import { address as toSolanaAddress, createSolanaRpc } from '@solana/kit'

export const DEFAULT_MAINNET_RPC = 'https://api.mainnet-beta.solana.com'
export const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
export const SOL_MINT = 'So11111111111111111111111111111111111111112'
export const SGT_GROUP_MINT = 'GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te'

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const BASE58_MAP = new Map<string, number>(
  Array.from(BASE58_ALPHABET).map((ch, idx) => [ch, idx]),
)

export function decodeBase58(input: string): Uint8Array {
  if (!input || typeof input !== 'string') {
    throw new Error('Invalid base58 input')
  }
  const bytes: number[] = [0]
  for (const ch of input) {
    const val = BASE58_MAP.get(ch)
    if (val === undefined) {
      throw new Error(`Invalid base58 character: ${ch}`)
    }
    let carry = val
    for (let j = 0; j < bytes.length; j++) {
      carry += bytes[j] * 58
      bytes[j] = carry & 0xff
      carry >>= 8
    }
    while (carry > 0) {
      bytes.push(carry & 0xff)
      carry >>= 8
    }
  }
  for (const ch of input) {
    if (ch === '1') {
      bytes.push(0)
    } else {
      break
    }
  }
  return new Uint8Array(bytes.reverse())
}

export function decodeBase64(input: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(input, 'base64'))
  }
  const binary = atob(input)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

export function isValidSolanaAddress(value: string): boolean {
  if (!value || value.length < 32 || value.length > 44) return false
  try {
    const decoded = decodeBase58(value)
    return decoded.length === 32
  } catch {
    return false
  }
}

export function verifyEd25519Signature(params: {
  address: string
  message: string
  signature: string
  encoding?: 'base64' | 'base58'
}): boolean {
  try {
    if (!isValidSolanaAddress(params.address)) return false
    const pubkey = decodeBase58(params.address)
    const messageBytes = new TextEncoder().encode(params.message)
    const rawSig =
      params.encoding === 'base58'
        ? decodeBase58(params.signature)
        : decodeBase64(params.signature)

    // MWA signMessages may return either:
    // 1) raw 64-byte Ed25519 signature, OR
    // 2) signed_payload = messageBytes + 64-byte signature (MWA spec)
    let sigBytes: Uint8Array
    if (rawSig.length === 64) {
      sigBytes = rawSig
    } else if (rawSig.length === messageBytes.length + 64) {
      // Check suffix 64 bytes (MWA spec: signed_payload = message || signature)
      const suffixSig = rawSig.slice(rawSig.length - 64)
      if (ed25519.verify(suffixSig, messageBytes, pubkey)) {
        return true
      }
      // Fallback: check prefix 64 bytes
      sigBytes = rawSig.slice(0, 64)
    } else if (rawSig.length > 64) {
      const suffixSig = rawSig.slice(rawSig.length - 64)
      if (ed25519.verify(suffixSig, messageBytes, pubkey)) {
        return true
      }
      sigBytes = rawSig.slice(0, 64)
    } else {
      return false
    }

    return ed25519.verify(sigBytes, messageBytes, pubkey)
  } catch {
    return false
  }
}

export function getMainnetRpc(rpcUrl?: string) {
  return createSolanaRpc(rpcUrl || DEFAULT_MAINNET_RPC)
}

export async function resolveSkrDomainServer(
  domain: string,
  rpcUrl?: string,
): Promise<{
  domain: string
  resolved: boolean
  owner: string | null
  nameAccount: string | null
  expiresAt: string | null
}> {
  const cleaned = domain.trim().toLowerCase()
  const normalizedLabel = cleaned.endsWith('.skr') ? cleaned : `${cleaned}.skr`
  const rpc = getMainnetRpc(rpcUrl)
  const record = await resolveSkrDomain(rpc, normalizedLabel)
  if (!record) {
    return {
      domain: normalizedLabel,
      resolved: false,
      owner: null,
      nameAccount: null,
      expiresAt: null,
    }
  }
  return {
    domain: normalizedLabel,
    resolved: true,
    owner: String(record.owner),
    nameAccount: String(record.nameAccount),
    expiresAt: record.expiresAt ? new Date(Number(record.expiresAt) * 1000).toISOString() : null,
  }
}

export async function lookupPrimarySkrDomainServer(
  ownerAddress: string,
  rpcUrl?: string,
): Promise<string | null> {
  if (!isValidSolanaAddress(ownerAddress)) return null
  try {
    const rpc = getMainnetRpc(rpcUrl)
    return await getPrimarySkrDomain(rpc, toSolanaAddress(ownerAddress))
  } catch {
    return null
  }
}

export async function verifySeekerGenesisTokenServer(
  ownerAddress: string,
  rpcUrl?: string,
): Promise<{
  hasSgt: boolean
  sgtCount: number
  sgtMemberNumbers: string[]
}> {
  if (!isValidSolanaAddress(ownerAddress)) {
    return { hasSgt: false, sgtCount: 0, sgtMemberNumbers: [] }
  }
  try {
    const rpc = getMainnetRpc(rpcUrl)
    const tokens = await getSeekerGenesisTokens(rpc, toSolanaAddress(ownerAddress))
    return {
      hasSgt: tokens.length > 0,
      sgtCount: tokens.length,
      sgtMemberNumbers: tokens.map((t) => t.memberNumber.toString()),
    }
  } catch {
    return { hasSgt: false, sgtCount: 0, sgtMemberNumbers: [] }
  }
}

export interface RpcHoldingRaw {
  mint: string
  uiAmount: number
  decimals: number
}

interface JsonRpcResponse<T> {
  result?: T
  error?: { code: number; message: string }
}

async function rpcCall<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: controller.signal,
    })
    if (!res.ok) return null
    const data = (await res.json()) as JsonRpcResponse<T>
    if (data.error || data.result === undefined) return null
    return data.result
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchWalletRpcSnapshot(
  ownerAddress: string,
  rpcUrl = DEFAULT_MAINNET_RPC,
): Promise<{
  solBalance: number
  splHoldings: RpcHoldingRaw[]
  recentSignatures: Array<{
    signature: string
    blockTime: number | null
    err: unknown
  }>
}> {
  const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
  const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'

  const [balRes, splRes, t22Res, sigRes] = await Promise.all([
    rpcCall<{ value: number }>(rpcUrl, 'getBalance', [ownerAddress, { commitment: 'confirmed' }]),
    rpcCall<{
      value: Array<{
        account: {
          data: {
            parsed: {
              info: {
                mint: string
                tokenAmount: { uiAmount: number | null; decimals: number }
              }
            }
          }
        }
      }>
    }>(rpcUrl, 'getTokenAccountsByOwner', [
      ownerAddress,
      { programId: TOKEN_PROGRAM },
      { encoding: 'jsonParsed', commitment: 'confirmed' },
    ]),
    rpcCall<{
      value: Array<{
        account: {
          data: {
            parsed: {
              info: {
                mint: string
                tokenAmount: { uiAmount: number | null; decimals: number }
              }
            }
          }
        }
      }>
    }>(rpcUrl, 'getTokenAccountsByOwner', [
      ownerAddress,
      { programId: TOKEN_2022_PROGRAM },
      { encoding: 'jsonParsed', commitment: 'confirmed' },
    ]),
    rpcCall<Array<{ signature: string; blockTime: number | null; err: unknown }>>(
      rpcUrl,
      'getSignaturesForAddress',
      [ownerAddress, { limit: 8, commitment: 'confirmed' }],
    ),
  ])

  const solBalance = balRes?.value ? balRes.value / 1_000_000_000 : 0
  const merged = new Map<string, RpcHoldingRaw>()

  for (const list of [splRes?.value ?? [], t22Res?.value ?? []]) {
    for (const item of list) {
      const info = item?.account?.data?.parsed?.info
      const uiAmount = info?.tokenAmount?.uiAmount ?? 0
      if (!info?.mint || uiAmount <= 0) continue
      const existing = merged.get(info.mint)
      if (existing) {
        existing.uiAmount += uiAmount
      } else {
        merged.set(info.mint, {
          mint: info.mint,
          uiAmount,
          decimals: info.tokenAmount.decimals,
        })
      }
    }
  }

  return {
    solBalance,
    splHoldings: Array.from(merged.values()),
    recentSignatures: sigRes ?? [],
  }
}

export async function fetchTokenLargestAccountsRpc(
  mint: string,
  rpcUrl = DEFAULT_MAINNET_RPC,
): Promise<Array<{ address: string; uiAmount: number; percentage: number | null }>> {
  const [largest, supply] = await Promise.all([
    rpcCall<{ value: Array<{ address: string; uiAmount: number | null }> }>(
      rpcUrl,
      'getTokenLargestAccounts',
      [mint],
    ),
    rpcCall<{ value: { uiAmount: number | null } }>(rpcUrl, 'getTokenSupply', [mint]),
  ])

  const totalSupply = supply?.value?.uiAmount ?? 0
  const accounts = largest?.value ?? []
  return accounts.slice(0, 10).map((acc) => {
    const amt = acc.uiAmount ?? 0
    return {
      address: acc.address,
      uiAmount: amt,
      percentage: totalSupply > 0 ? Number(((amt / totalSupply) * 100).toFixed(2)) : null,
    }
  })
}
