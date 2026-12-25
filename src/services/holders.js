import { AccountLayout, TOKEN_PROGRAM_ID } from '@solana/spl-token'
import { IS_MAINNET, TOKEN_MINT } from '../config'

export const groupHolders = (accounts) => {
  const totals = new Map()
  for (const { owner, amount } of accounts) {
    if (amount > 0n) totals.set(owner, (totals.get(owner) || 0n) + amount)
  }
  return [...totals]
    .map(([owner, amount]) => ({ owner, amount }))
    .sort((a, b) => (b.amount > a.amount ? 1 : b.amount < a.amount ? -1 : 0))
}

// Basis points keep the percentage exact for BigInt amounts.
export const shareOf = (amount, supply) => (supply > 0n ? Number((amount * 1_000_000n) / supply) / 10_000 : 0)

export const fetchHolders = async (connection) => {
  if (IS_MAINNET) {
    // Scanning every account is too heavy on mainnet, so load the 20 largest.
    const { value } = await connection.getTokenLargestAccounts(TOKEN_MINT)
    const infos = await connection.getMultipleAccountsInfo(value.map((v) => v.address))
    const accounts = infos.filter(Boolean).map((info) => AccountLayout.decode(info.data))
    return { holders: groupHolders(accounts.map((a) => ({ owner: a.owner.toBase58(), amount: a.amount }))), complete: false }
  }
  const found = await connection.getProgramAccounts(TOKEN_PROGRAM_ID, {
    filters: [{ dataSize: AccountLayout.span }, { memcmp: { offset: 0, bytes: TOKEN_MINT.toBase58() } }],
  })
  const accounts = found.map(({ account }) => AccountLayout.decode(account.data))
  return { holders: groupHolders(accounts.map((a) => ({ owner: a.owner.toBase58(), amount: a.amount }))), complete: true }
}
