import { PublicKey, SystemProgram, Transaction, VersionedTransaction } from '@solana/web3.js'
import { ASSOCIATED_TOKEN_PROGRAM_ID, NATIVE_MINT, TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from '@solana/spl-token'
import { IS_MAINNET, TOKEN_MINT } from '../config'
import { fetchBalance } from './token'

// Swaps go through Raydium's public pools. Raydium finds the route and prepares the transaction,
// this site checks it, and the visitor's own wallet signs it. Gladtip adds no fee,
// but the treasury owns the launch pool's deposit, so it earns most of that pool's 0.25% fee.
const NET = IS_MAINNET ? '' : '-devnet'
const TRADE = `https://transaction-v1${NET}.raydium.io`
const POOLS = `https://api-v3${NET}.raydium.io`
const ROUTER = IS_MAINNET ? 'routeUGWgWzqBWFcrCfv8tritsqukccJPu3q5GPP3xS' : 'DRaybByLpbUL57LJARs3j8BitTxVfzBg351EaMr5UTCd'
const PRIORITY = 50_000n // micro-lamports per unit, under 0.0001 SOL per swap
const MAX_UNITS = 1_400_000n

const ICONS = 'https://static.datapi.jup.ag/token-icons'
export const SOL = { symbol: 'SOL', mint: NATIVE_MINT, decimals: 9, icon: `${ICONS}/79a96c7b893fd899512411dd07a8adf6f9e26dd135989f51d46ddb50f0b8bb6c.webp` }
export const GLADTIP = { symbol: 'GLADTIP', mint: TOKEN_MINT, decimals: 9, icon: '/icon.svg' }
const usdc = (mint) => ({ symbol: 'USDC', mint: new PublicKey(mint), decimals: 6, icon: `${ICONS}/6c4e5669d2a438653105399865445682e4a6cb51e19e1e61dc97578cd27bb9b2.webp` })
export const OTHERS = IS_MAINNET ? [
  SOL,
  usdc('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'),
  { symbol: 'USDT', mint: new PublicKey('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'), decimals: 6, icon: `${ICONS}/36574a5ee2cd469e059d070180985e59fbd57c82a54ea95763fab39973174100.webp` },
  { symbol: 'JUP', mint: new PublicKey('JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'), decimals: 6, icon: `${ICONS}/12254fdd34fa9a0ad62075bd3872df61e28584f9519fe00c744b71b514d4c3d7.webp` },
  { symbol: 'BONK', mint: new PublicKey('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'), decimals: 5, icon: `${ICONS}/7461f749f396872bdba0559323970190e22056d87f08792ce597c00f3c23a6d0.webp` },
] : [SOL, usdc('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU')]

const REASONS = {
  ROUTE_NOT_FOUND: 'There is no way to swap these two coins right now.',
  INSUFFICIENT_LIQUIDITY: 'That amount is too small or too large for the pool.',
}
const ask = async (url, options) => {
  const response = await fetch(url, options)
  if (response.status === 429) throw new Error('Raydium is busy. Wait a moment and try again.')
  const body = await response.json().catch(() => null)
  if (!body?.success) throw new Error(REASONS[body?.msg] || 'Raydium could not price this swap right now.')
  return body
}

export const fetchCoinBalance = async (connection, owner, coin) =>
  coin === SOL ? BigInt(await connection.getBalance(owner)) : fetchBalance(connection, owner, coin.mint)

export const fetchQuote = async ({ from, to, amount, slippageBps }, signal) => {
  const query = new URLSearchParams({
    inputMint: from.mint, outputMint: to.mint, amount, slippageBps, txVersion: 'V0',
  })
  const answer = await ask(`${TRADE}/compute/swap-base-in?${query}`, { signal })
  const { data } = answer
  const minimum = BigInt(data.otherAmountThreshold)
  const output = BigInt(data.outputAmount)
  if (data.inputMint !== from.mint.toBase58() || data.outputMint !== to.mint.toBase58() || BigInt(data.inputAmount) !== amount
    || minimum <= 0n || minimum < (output * BigInt(10_000 - slippageBps)) / 10_000n - 1n) {
    throw new Error('Raydium returned a price for a different swap.')
  }
  return {
    from, to, amount, output, minimum, answer,
    // Raydium reports how far the price is pushed. Turn it into how much less the visitor receives.
    impact: (1 - 1 / (1 + Math.max(0, data.priceImpactPct) / 100)) * 100,
    // Each step charges its own pool fee.
    feePercent: (1 - data.routePlan.reduce((left, step) => left * (1 - step.feeRate / 10_000), 1)) * 100,
    route: data.routePlan.map((step) => step.outputMint),
  }
}

const fail = () => { throw new Error('The prepared swap did not match what you asked for, so it was stopped.') }
const u64 = (data, offset) => new DataView(data.buffer, data.byteOffset, data.byteLength).getBigUint64(offset, true)

// Raydium's server prepares the transaction, so make sure it does this swap and nothing else.
export const checkSwap = (message, owner, { from, to, amount, minimum }) => {
  const keys = message.staticAccountKeys.map((key) => key.toBase58())
  const me = owner.toBase58()
  const inAccount = getAssociatedTokenAddressSync(from.mint, owner).toBase58()
  const outAccount = getAssociatedTokenAddressSync(to.mint, owner).toBase58()
  const wrapped = getAssociatedTokenAddressSync(NATIVE_MINT, owner).toBase58()
  if (message.header.numRequiredSignatures !== 1 || keys[0] !== me) fail()

  let swaps = 0
  let deposits = 0
  for (const { programIdIndex, accountKeyIndexes, data } of message.compiledInstructions) {
    const account = (n) => keys[accountKeyIndexes[n]]
    switch (keys[programIdIndex]) {
      case ROUTER:
        if (data[0] !== 0 || data.length < 17 || u64(data, 1) !== amount || u64(data, 9) < minimum) fail()
        if (account(4) !== me || account(5) !== inAccount || account(6) !== outAccount) fail()
        swaps += 1
        break
      case SystemProgram.programId.toBase58(): // put the SOL being spent into the visitor's own wrapped account
        if (from !== SOL || data.length !== 12 || data[0] !== 2 || u64(data, 4) !== amount || account(1) !== wrapped) fail()
        deposits += 1
        break
      case TOKEN_PROGRAM_ID.toBase58(): // 17 updates that balance, 9 turns it back into SOL
        if (account(0) !== wrapped || !(data[0] === 17 || (data[0] === 9 && account(1) === me && account(2) === me))) fail()
        break
      case ASSOCIATED_TOKEN_PROGRAM_ID.toBase58():
        if (account(2) !== me || data[0] > 1) fail()
        break
      case 'ComputeBudget111111111111111111111111111111':
        if (data[0] === 3 ? u64(data, 1) > PRIORITY : data[0] !== 2) fail()
        break
      default:
        fail()
    }
  }
  if (swaps !== 1 || deposits !== (from === SOL ? 1 : 0)) fail()
}

export const buildSwap = async (connection, owner, quote, blockhash, versions) => {
  const { from, to, answer } = quote
  const { data } = await ask(`${TRADE}/transaction/swap-base-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      computeUnitPriceMicroLamports: PRIORITY.toString(),
      swapResponse: answer,
      txVersion: versions?.has(0) ? 'V0' : 'LEGACY', // Trust Wallet only signs the older kind
      wallet: owner.toBase58(),
      wrapSol: from === SOL,
      unwrapSol: to === SOL,
      inputAccount: from === SOL ? undefined : getAssociatedTokenAddressSync(from.mint, owner).toBase58(),
    }),
  })
  if (data.length !== 1) throw new Error('This swap needs several steps. Try a smaller amount or another coin.')

  const tx = VersionedTransaction.deserialize(Uint8Array.from(atob(data[0].transaction), (c) => c.charCodeAt(0)))
  checkSwap(tx.message, owner, quote)
  tx.message.recentBlockhash = blockhash

  // Try it without sending, so problems show up before the wallet asks.
  const { value } = await connection.simulateTransaction(tx, { sigVerify: false, commitment: 'confirmed' })
  if (value.err) {
    const log = (value.logs || []).join(' ')
    console.error('Swap test failed:', value.err, value.logs)
    if (/slippage/i.test(log)) throw new Error('The price moved. Check the new quote and try again.')
    if (/insufficient lamports|insufficient funds/i.test(log) || /AccountNotFound|InvalidAccountForFee|InsufficientFunds/.test(JSON.stringify(value.err))) {
      throw new Error('You need a little more SOL for this swap and its network fee.')
    }
    throw new Error('Solana would reject this swap right now. Nothing was sent.')
  }
  return versions?.has(0) ? tx : Transaction.from(tx.serialize())
}

export const MAX_FEE = (PRIORITY * MAX_UNITS) / 1_000_000n + 5_000n

export const fetchPool = async (signal) => {
  const query = new URLSearchParams({
    mint1: TOKEN_MINT, mint2: NATIVE_MINT, poolType: 'all', poolSortField: 'liquidity', sortType: 'desc', pageSize: 1, page: 1,
  })
  const { data } = await ask(`${POOLS}/pools/info/mint?${query}`, { signal })
  const pool = data.data[0]
  if (!pool) return null
  const ours = pool.mintA.address === TOKEN_MINT.toBase58()
  const coins = ours ? pool.mintAmountA : pool.mintAmountB
  const sol = ours ? pool.mintAmountB : pool.mintAmountA
  return { id: pool.id, coins, sol, perSol: coins / sol, feePercent: pool.feeRate * 100, locked: pool.burnPercent }
}
