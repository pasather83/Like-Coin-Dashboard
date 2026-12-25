// The exact calls made to Solana programs. No decisions are made in this file.
import * as R from '@raydium-io/raydium-sdk-v2'
import BN from 'bn.js'
import { PublicKey, SystemProgram, TransactionInstruction } from '@solana/web3.js'
import {
  ASSOCIATED_TOKEN_PROGRAM_ID, NATIVE_MINT, TOKEN_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction,
  createCloseAccountInstruction, createSyncNativeInstruction, getAssociatedTokenAddressSync,
} from '@solana/spl-token'

export const METADATA_PROGRAM = new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s')
export const LOCK_PROGRAM = new PublicKey('LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn')
export const RAYDIUM = { 'mainnet-beta': R.ALL_PROGRAM_ID, devnet: R.DEVNET_PROGRAM_ID }

export const tokensOf = (mint, owner) => getAssociatedTokenAddressSync(mint, owner, true)
export const openTokens = (payer, mint, owner) => createAssociatedTokenAccountIdempotentInstruction(payer, tokensOf(mint, owner), owner, mint)
const key = (pubkey, flags = '') => ({ pubkey, isSigner: flags.includes('s'), isWritable: flags.includes('w') })
const u64 = (value) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(value)); return b }
const bn = (value) => new BN(value.toString())

// ---- Token name and image (Metaplex) ----
export const metadataOf = (mint) => PublicKey.findProgramAddressSync([Buffer.from('metadata'), METADATA_PROGRAM.toBuffer(), mint.toBuffer()], METADATA_PROGRAM)[0]
const text = (value) => { const b = Buffer.from(value, 'utf8'); const size = Buffer.alloc(4); size.writeUInt32LE(b.length); return Buffer.concat([size, b]) }
export const createMetadata = ({ mint, payer, controller, name, symbol, uri }) => new TransactionInstruction({
  programId: METADATA_PROGRAM,
  keys: [key(metadataOf(mint), 'w'), key(mint), key(payer, 's'), key(payer, 'sw'), key(controller), key(SystemProgram.programId)],
  data: Buffer.concat([
    Buffer.from([33]), text(name), text(symbol), text(uri),
    Buffer.from([0, 0]), // no royalty
    Buffer.from([0, 0, 0]), // no creators, collection or uses
    Buffer.from([1, 0]), // details can be updated later; no collection details
  ]),
})
export const readMetadata = (data) => {
  let at = 65
  const next = () => { const size = data.readUInt32LE(at); const value = data.subarray(at + 4, at + 4 + size).toString('utf8').replace(/\0+$/, ''); at += 4 + size; return value }
  return { controller: new PublicKey(data.subarray(1, 33)), mint: new PublicKey(data.subarray(33, 65)), name: next(), symbol: next(), uri: next() }
}

// ---- Locks (Jupiter Lock) ----
const lockPda = (...seeds) => PublicKey.findProgramAddressSync(seeds, LOCK_PROGRAM)[0]
const lockEvents = lockPda(Buffer.from('__event_authority'))
export const lockAddress = (base) => lockPda(Buffer.from('escrow'), base.toBuffer())
const lockCall = (discriminator, keys, ...data) => new TransactionInstruction({
  programId: LOCK_PROGRAM, keys: [...keys, key(lockEvents), key(LOCK_PROGRAM)], data: Buffer.concat([Buffer.from(discriminator), ...data]),
})
export const createLock = ({ base, mint, sender, recipient, terms }) => {
  const lock = lockAddress(base)
  return [
    openTokens(sender, mint, lock),
    openTokens(sender, mint, recipient),
    lockCall([23, 100, 197, 94, 222, 153, 38, 90], [
      key(base, 'sw'), key(lock, 'w'), key(tokensOf(mint, lock), 'w'), key(sender, 'sw'), key(tokensOf(mint, sender), 'w'),
      key(recipient), key(TOKEN_PROGRAM_ID), key(SystemProgram.programId),
    ],
    u64(terms.start), u64(terms.cliff), u64(terms.every), u64(terms.atCliff), u64(terms.perRelease), u64(terms.releases),
    Buffer.from([0, 0])), // 0, 0: nobody can redirect it, nobody can cancel it
  ]
}
export const claimLock = ({ base, mint, recipient }) => {
  const lock = lockAddress(base)
  return lockCall([62, 198, 214, 193, 213, 159, 108, 210], [
    key(lock, 'w'), key(tokensOf(mint, lock), 'w'), key(recipient, 'sw'), key(tokensOf(mint, recipient), 'w'), key(TOKEN_PROGRAM_ID),
  ], u64(2n ** 64n - 1n))
}
export const readLock = (data) => {
  const address = (i) => new PublicKey(data.subarray(8 + i * 32, 40 + i * 32))
  const number = (i) => data.readBigUInt64LE(144 + i * 8)
  return {
    recipient: address(0), mint: address(1), sender: address(2), redirect: data[137], cancel: data[138],
    cliff: number(0), every: number(1), atCliff: number(2), perRelease: number(3), releases: number(4), claimed: number(5), start: number(6), cancelledAt: number(7),
  }
}

// ---- Trading pool (Raydium) ----
export const poolFor = (raydium, token, id) => {
  const program = raydium.CREATE_CPMM_POOL_PROGRAM
  const configId = R.getCpmmPdaAmmConfigId(program, 0).publicKey // the 0.25% trading fee tier
  const [mintA, mintB] = Buffer.compare(token.toBuffer(), NATIVE_MINT.toBuffer()) < 0 ? [token, NATIVE_MINT] : [NATIVE_MINT, token]
  const keys = R.getCreatePoolKeys({ poolId: id, programId: program, configId, mintA, mintB })
  return { ...keys, raydium, program, configId, mintA, mintB, vault: (mint) => (mint.equals(mintA) ? keys.vaultA : keys.vaultB) }
}
export const readPoolConfig = (data) => { const c = R.CpmmConfigInfoLayout.decode(data); return { tradingFee: Number(c.tradeFeeRate) / 1e6, createFee: BigInt(c.createPoolFee.toString()), disabled: c.disableCreatePool } }
export const readPool = (data) => R.CpmmPoolInfoLayout.decode(data)
export const openPool = (p, owner, coins, lamports) => {
  const amount = (mint) => bn(mint.equals(NATIVE_MINT) ? lamports : coins)
  const wrapped = tokensOf(NATIVE_MINT, owner)
  return [
    openTokens(owner, NATIVE_MINT, owner),
    SystemProgram.transfer({ fromPubkey: owner, toPubkey: wrapped, lamports }),
    createSyncNativeInstruction(wrapped),
    R.makeCreateCpmmPoolInInstruction(
      p.program, owner, p.configId, p.authority, p.poolId, p.mintA, p.mintB, p.lpMint,
      tokensOf(p.mintA, owner), tokensOf(p.mintB, owner), tokensOf(p.lpMint, owner), p.vaultA, p.vaultB, p.raydium.CREATE_CPMM_POOL_FEE_ACC,
      TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, p.observationId, amount(p.mintA), amount(p.mintB), new BN(0),
    ),
    createCloseAccountInstruction(wrapped, owner, owner),
  ]
}
export const lockPool = (p, owner, certificate, certificateOwner, shares) => R.cpmmLockPositionInstruction({
  programId: p.raydium.LOCK_CPMM_PROGRAM, auth: p.raydium.LOCK_CPMM_AUTH, payer: owner, liquidityOwner: owner, nftOwner: certificateOwner,
  nftMint: certificate, nftAccount: tokensOf(certificate, certificateOwner), poolId: p.poolId,
  lockPda: R.getCpLockPda(p.raydium.LOCK_CPMM_PROGRAM, certificate).publicKey, mintLp: p.lpMint,
  userLpVault: tokensOf(p.lpMint, owner), lockLpVault: tokensOf(p.lpMint, p.raydium.LOCK_CPMM_AUTH), poolVaultA: p.vaultA, poolVaultB: p.vaultB,
  metadataAccount: R.getPdaMetadataKey(certificate).publicKey, lpAmount: bn(shares), withMetadata: true,
})
export const collectPoolFees = (p, certificate, certificateOwner, shares) => R.collectCpFeeInstruction({
  programId: p.raydium.LOCK_CPMM_PROGRAM, auth: p.raydium.LOCK_CPMM_AUTH, nftOwner: certificateOwner, nftMint: certificate,
  nftAccount: tokensOf(certificate, certificateOwner), lockPda: R.getCpLockPda(p.raydium.LOCK_CPMM_PROGRAM, certificate).publicKey,
  poolId: p.poolId, mintLp: p.lpMint, userVaultA: tokensOf(p.mintA, certificateOwner), userVaultB: tokensOf(p.mintB, certificateOwner),
  poolVaultA: p.vaultA, poolVaultB: p.vaultB, mintA: p.mintA, mintB: p.mintB, lockLpVault: tokensOf(p.lpMint, p.raydium.LOCK_CPMM_AUTH),
  lpFeeAmount: bn(shares), cpmmProgram: p.program, cpmmAuthProgram: p.authority,
})
export { ASSOCIATED_TOKEN_PROGRAM_ID }
