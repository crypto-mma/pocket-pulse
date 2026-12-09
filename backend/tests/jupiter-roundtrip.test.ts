import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  generateKeyPair,
  getAddressFromPublicKey,
  getBase64Encoder,
  getCompiledTransactionMessageDecoder,
  getSignatureFromTransaction,
  getTransactionCodec,
  getTransactionDecoder,
  signBytes,
} from '@solana/kit'
import { describe, expect, it } from 'vitest'

// Mirrors app/src/features/pocketpulse/exit-actions.ts: base64 Jupiter tx -> decode -> wallet
// signs message bytes -> re-encode -> signature readable. Fixture captured from the live proxy.
const fixture = readFileSync(
  fileURLToPath(new URL('./fixtures/jupiter-skr-usdc-swap.b64', import.meta.url)),
  'utf8',
).trim()

describe('Jupiter swap transaction round-trip', () => {
  it('decodes, accepts a fee-payer signature and re-encodes losslessly', async () => {
    const tx = getTransactionDecoder().decode(getBase64Encoder().encode(fixture))
    const message = getCompiledTransactionMessageDecoder().decode(tx.messageBytes)
    const feePayer = message.staticAccounts[0]
    expect(Object.keys(tx.signatures)[0]).toBe(feePayer)
    expect(tx.signatures[feePayer]).toBeNull()

    // Stand-in wallet: sign the exact message bytes (what an MWA wallet does).
    const kp = await generateKeyPair()
    const sig = await signBytes(kp.privateKey, tx.messageBytes)
    const signed = { ...tx, signatures: { ...tx.signatures, [feePayer]: sig } }

    const codec = getTransactionCodec()
    const reencoded = codec.decode(codec.encode(signed))
    expect(Array.from(reencoded.messageBytes)).toEqual(Array.from(tx.messageBytes))
    expect(getSignatureFromTransaction(reencoded)).toBeTruthy()
    expect(await getAddressFromPublicKey(kp.publicKey)).toBeTruthy()
  })
})
