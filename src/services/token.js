import { PublicKey, Transaction } from '@solana/web3.js'
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAccount,
  getAssociatedTokenAddressSync,
  TokenAccountNotFoundError,
} from '@solana/spl-token'
import { TOKEN_MINT } from '../config'

export const fetchBalance = async (connection, owner) => {
  try {
    return (await getAccount(connection, getAssociatedTokenAddressSync(TOKEN_MINT, owner))).amount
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
      .map(async ({ signature, blockTime }) => {
        const tx = await connection.getTransaction(signature, {
          commitment: 'confirmed',
          maxSupportedTransactionVersion: 0,
        })
        return { signature, blockTime, change: balanceChange(tx?.meta, owner.toBase58()) }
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
export const buildTransfer = (sender, recipient, rawAmount, decimals) => {
  const from = getAssociatedTokenAddressSync(TOKEN_MINT, sender)
  const to = getAssociatedTokenAddressSync(TOKEN_MINT, recipient)
  return new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(sender, to, recipient, TOKEN_MINT),
    createTransferCheckedInstruction(from, TOKEN_MINT, to, sender, rawAmount, decimals),
  )
}
