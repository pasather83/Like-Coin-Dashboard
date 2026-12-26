import { PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js'
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAccount,
  getAssociatedTokenAddressSync,
  TokenAccountNotFoundError,
} from '@solana/spl-token'
import { TOKEN_MINT } from '../config'

const MEMO_PROGRAM = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')
export const NOTE_LIMIT = 140
// Notes come from strangers: drop invisible characters that can disguise text, and keep them short.
export const cleanText = (text, limit = NOTE_LIMIT) => [...text.replace(/[\p{Cc}\p{Cf}\p{Co}\p{Zl}\p{Zp}]+/gu, ' ').trim()].slice(0, limit).join('')

export const fetchBalance = async (connection, owner, mint = TOKEN_MINT) => {
  try {
    return (await getAccount(connection, getAssociatedTokenAddressSync(mint, owner))).amount
  } catch (err) {
    if (err instanceof TokenAccountNotFoundError) return 0n
    throw err
  }
}

const ownerAmount = (balances, owner) =>
  (balances || [])
    .filter((b) => b.mint === TOKEN_MINT.toBase58() && b.owner === owner)
    .reduce((sum, b) => sum + BigInt(b.uiTokenAmount.amount), 0n)

// How much a transaction changed the owner's token balance (raw units).
export const balanceChange = (meta, owner) =>
  ownerAmount(meta?.postTokenBalances, owner) - ownerAmount(meta?.preTokenBalances, owner)

export const fetchTransfers = async (connection, owner, limit = 5) => {
  const account = getAssociatedTokenAddressSync(TOKEN_MINT, owner)
  const signatures = await connection.getSignaturesForAddress(account, { limit })
  const transfers = await Promise.all(
    signatures
      .filter((s) => !s.err)
      .map(async ({ signature, blockTime, memo }) => {
        const tx = await connection.getTransaction(signature, {
          commitment: 'confirmed',
          maxSupportedTransactionVersion: 0,
        })
        const change = balanceChange(tx?.meta, owner.toBase58())
        // In a tip, the person who paid for the transaction also sent the coins. In a swap, the pool did.
        const payer = tx?.transaction.message.staticAccountKeys?.[0]?.toBase58() ?? tx?.transaction.message.accountKeys?.[0]?.toBase58()
        const from = change > 0n && payer && balanceChange(tx.meta, payer) === -change ? payer : null
        // Solana lists notes as "[length] text".
        const note = from || change < 0n ? cleanText(memo?.replace(/^\[\d+\] /, '') || '') : ''
        return { signature, blockTime, change, from, note }
      }),
  )
  return transfers.filter((t) => t.change !== 0n)
}

export const parseRecipient = (text, sender) => {
  let recipient
  try {
    recipient = new PublicKey(text.trim())
  } catch {
    throw new Error('That is not a valid Solana address.')
  }
  if (!PublicKey.isOnCurve(recipient.toBytes()) || recipient.equals(TOKEN_MINT)) {
    throw new Error('Enter a personal wallet address, not a token or program address.')
  }
  if (sender && recipient.equals(sender)) throw new Error('That is your own wallet.')
  return recipient
}

// The visitor's own wallet signs this; the site never holds a key.
export const buildTransfer = (sender, recipient, rawAmount, decimals, note = '') => {
  const from = getAssociatedTokenAddressSync(TOKEN_MINT, sender)
  const to = getAssociatedTokenAddressSync(TOKEN_MINT, recipient)
  const tx = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(sender, to, recipient, TOKEN_MINT),
    createTransferCheckedInstruction(from, TOKEN_MINT, to, sender, rawAmount, decimals),
  )
  const text = cleanText(note)
  if (text) tx.add(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [], data: new TextEncoder().encode(text) }))
  return tx
}
