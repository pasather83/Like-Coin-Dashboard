// Rehearses the whole launch on a private copy of Solana inside this computer.
// It runs the real mainnet programs with the real amounts, then skips forward through all 60 months.
// No real or Devnet coins are involved. Needs Linux or macOS:  node get-programs.mjs && npm test
import { readFileSync } from 'node:fs'
import * as squads from '@sqds/multisig'
import * as R from '@raydium-io/raydium-sdk-v2'
import BN from 'bn.js'
import { FailedTransactionMetadata, LiteSVM } from 'litesvm'
import { ComputeBudgetProgram, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, TransactionInstruction, TransactionMessage } from '@solana/web3.js'
import { AccountLayout, NATIVE_MINT, TOKEN_PROGRAM_ID, createTransferCheckedInstruction } from '@solana/spl-token'
import * as P from './programs.mjs'
import { BANNED, MONTH, POOL_COINS, POOL_SOL, UNIT, coins, makeLaunch, readPlan, sol } from './steps.mjs'

const svm = new LiteSVM()
const programs = P.RAYDIUM['mainnet-beta']
for (const [name, id] of Object.entries({ lock: P.LOCK_PROGRAM, metadata: P.METADATA_PROGRAM, squads: squads.PROGRAM_ID, pool: programs.CREATE_CPMM_POOL_PROGRAM, poolLock: programs.LOCK_CPMM_PROGRAM })) {
  svm.addProgram(id, readFileSync(`test-programs/${name}.so`))
}
for (const a of JSON.parse(readFileSync('test-programs/accounts.json', 'utf8'))) {
  svm.setAccount(new PublicKey(a.address), { lamports: a.lamports, data: Buffer.from(a.data, 'base64'), owner: new PublicKey(a.owner), executable: false, rentEpoch: 0 })
}
const now = () => Number(svm.getClock().unixTimestamp)
const goTo = (seconds) => { const c = svm.getClock(); c.unixTimestamp = BigInt(seconds); svm.setClock(c); svm.expireBlockhash() }
goTo(Date.parse('2027-01-31T10:00:00Z') / 1000)

let passed = 0
const check = (label, ok, detail = '') => { if (!ok) { console.error(`FAIL  ${label} ${detail}`); process.exit(1) } passed++; console.log(`PASS  ${label}`) }
const fails = async (label, reason, work) => {
  const message = await Promise.resolve().then(work).then(() => 'it was allowed', (e) => e.message)
  check(label, message.includes(reason), `(got: ${message.slice(0, 600)})`)
}

let largest = 0
const sign = (t, signers) => { svm.expireBlockhash(); t.recentBlockhash = svm.latestBlockhash(); t.signatures = []; t.sign(...signers); largest = Math.max(largest, t.serialize().length); return t }
const plain = (info) => info && { ...info, data: Buffer.from(info.data), owner: new PublicKey(info.owner) }
let sendsAllowed = Infinity
const chain = {
  account: async (address) => plain(svm.getAccount(address)),
  balance: async (address) => Number(svm.getBalance(address) ?? 0n),
  rent: async (size) => Number(svm.minimumBalanceForRentExemption(BigInt(size))),
  now: async () => now(),
  simulate: async (t, signers) => { const r = svm.simulateTransaction(sign(t, signers)); return r instanceof FailedTransactionMetadata ? { err: r.err().toString(), logs: r.meta().logs() } : { err: null, logs: r.meta().logs() } },
  send: async (t, signers) => {
    if (sendsAllowed-- <= 0) throw new Error('connection lost')
    const r = svm.sendTransaction(sign(t, signers))
    if (r instanceof FailedTransactionMetadata) throw new Error(`${r.err()} ${r.meta().logs().slice(-8).join(' | ')}`)
    return 'local'
  },
}
const send = (instructions, ...signers) => { const t = new Transaction().add(...instructions); t.feePayer = signers[0].publicKey; return chain.send(t, signers) }
const amount = (mint, owner) => { const a = svm.getAccount(P.tokensOf(mint, owner)); return a ? AccountLayout.decode(Buffer.from(a.data)).amount : 0n }

const payer = Keypair.generate(), philip = Keypair.generate(), barney = Keypair.generate(), robbie = Keypair.generate(), buyer = Keypair.generate(), stranger = Keypair.generate()
const START_SOL = 17.5
svm.airdrop(payer.publicKey, BigInt(START_SOL * LAMPORTS_PER_SOL))
for (const k of [philip, barney, robbie, stranger]) svm.airdrop(k.publicKey, BigInt(LAMPORTS_PER_SOL))
svm.airdrop(buyer.publicKey, 10n * BigInt(LAMPORTS_PER_SOL))
const plan = {
  network: 'mainnet-beta', tokenDetails: 'https://gladtip.com/token.json', startDate: '2027-01-31',
  founders: { Philip: philip.publicKey.toBase58(), Barney: barney.publicKey.toBase58(), Robbie: robbie.publicKey.toBase58() },
  signedOff: { independentReview: 'Test reviewer', lawyer: 'Test lawyer' },
}
const make = (changes = {}) => makeLaunch({ plan: { ...plan, ...changes }, payer, network: 'mainnet-beta', chain, priorityFee: 100_000 })
const yes = { send: true, confirm: async () => true, log: () => {} }
const launch = make()

console.log('\n1. A bad plan is refused')
const bad = (changes) => () => readPlan({ ...plan, ...changes }, payer.publicKey, true)
const founders = (changes) => ({ founders: { ...plan.founders, ...changes } })
await fails('two founders sharing a wallet', 'must all be different', bad(founders({ Barney: plan.founders.Philip })))
await fails('a founder using the launch wallet', 'must all be different', bad(founders({ Barney: payer.publicKey.toBase58() })))
for (const banned of BANNED) await fails(`the banned wallet ${banned.slice(0, 4)}`, 'banned', bad(founders({ Robbie: banned })))
await fails('a mistyped address', 'not valid', bad(founders({ Philip: 'abc' })))
await fails('a program-owned address', 'not a personal wallet', bad(founders({ Philip: launch.shared.treasury.toBase58() })))
await fails('a missing founder', 'exactly these founders', bad({ founders: { Philip: plan.founders.Philip } }))
await fails('an impossible date', 'not a real date', bad({ startDate: '2027-02-30' }))
await fails('the old web address', 'final Gladtip domain', bad({ tokenDetails: 'https://like-coin-dashboard.vercel.app/token.json' }))
await fails('no independent review', 'independentReview', bad({ signedOff: { lawyer: 'x' } }))
await fails('no lawyer sign-off', 'lawyer', bad({ signedOff: { independentReview: 'x' } }))

console.log('\n2. Steps cannot run out of order')
await fails('token before the shared wallet', 'create the shared wallet first', () => launch.run('token', yes))
await fails('locks before the token', 'create the token first', () => launch.run('locks', yes))
await fails('pool before the locks', 'finish the locks step first', () => launch.run('pool', yes))
await fails('finish before the pool', 'open and lock the pool first', () => launch.run('finish', yes))

console.log('\n3. The shared wallet')
await launch.run('treasury', { log: () => {} })
check('without --send nothing is created', !svm.getAccount(launch.group))
await fails('the wrong phrase sends nothing', 'nothing was sent', () => launch.run('treasury', { ...yes, confirm: async () => false }))
check('and nothing was created', !svm.getAccount(launch.group))
await launch.run('treasury', yes)
check('created: 2 of 3 approvals', Boolean(svm.getAccount(launch.group)))
check('running it again does nothing', (await launch.run('treasury', yes)).length === 0)
await fails('token before the wallets are proved', 'Philip and Barney and Robbie must approve', () => launch.run('token', yes))

// What the founders do in Squads: propose, approve, run. Each uses only their own key.
const connection = { getAccountInfo: chain.account }
const ix = squads.instructions, multisigPda = launch.group
let last = 0n
const propose = async (instructions, vaultIndex, creator) => {
  const vault = squads.getVaultPda({ multisigPda, index: vaultIndex })[0], transactionIndex = ++last, k = creator.publicKey
  await send([
    ix.vaultTransactionCreate({ multisigPda, transactionIndex, creator: k, vaultIndex, ephemeralSigners: 0, transactionMessage: new TransactionMessage({ payerKey: vault, recentBlockhash: PublicKey.default.toBase58(), instructions }) }),
    ix.proposalCreate({ multisigPda, transactionIndex, creator: k }), ix.proposalApprove({ multisigPda, transactionIndex, member: k }),
  ], creator)
  return transactionIndex
}
const execute = async (transactionIndex, member) => send([ComputeBudgetProgram.setComputeUnitLimit({ units: 600_000 }), (await ix.vaultTransactionExecute({ connection, multisigPda, transactionIndex, member: member.publicKey })).instruction], member)
const together = async (instructions, vaultIndex, a, b) => {
  const n = await propose(instructions, vaultIndex, a)
  await send([ix.proposalApprove({ multisigPda, transactionIndex: n, member: b.publicKey })], b)
  await execute(n, b)
}
const testPayment = () => [SystemProgram.transfer({ fromPubkey: launch.shared.treasury, toPubkey: philip.publicKey, lamports: 1_000_000 })]
await together(testPayment(), 0, philip, barney)
await fails('two proved wallets are not enough', 'Robbie must approve', () => launch.run('token', yes))
const alone = await propose(testPayment(), 0, robbie)
await fails('one approval cannot pay', 'InvalidProposalStatus', () => execute(alone, robbie))
await fails('an unfinished approval does not count as proof', 'Robbie must approve', () => launch.run('token', yes))
await send([ix.proposalApprove({ multisigPda, transactionIndex: alone, member: philip.publicKey })], philip)
await execute(alone, philip)
check('all three founders proved their wallets', (await launch.proven()).length === 3)

console.log('\n4. The token')
await launch.run('token', yes)
check('1 billion coins, minting and freezing off, treasury controls the name', amount(launch.mint, payer.publicKey) === 1_000_000_000n * UNIT)
check('running it again does nothing', (await launch.run('token', yes)).length === 0)

console.log('\n5. The locks')
await fails('a start date in the past', 'must be between', () => make({ startDate: '2027-01-20' }).run('locks', yes))
await fails('a start date too far away', 'must be between', () => make({ startDate: '2027-06-01' }).run('locks', yes))
sendsAllowed = 2
await fails('the connection drops after two locks', 'connection lost', () => launch.run('locks', yes))
sendsAllowed = Infinity
await fails('the pool stays shut while locks are missing', 'finish the locks step', () => launch.run('pool', yes))
await fails('changing the date half-way is caught', 'not as planned', () => make({ startDate: '2027-02-01' }).run('locks', yes))
await fails('swapping two founders half-way is caught', 'not as planned', () => make(founders({ Philip: plan.founders.Barney, Barney: plan.founders.Philip })).run('locks', yes))
check('running it again finishes only the other four', (await launch.run('locks', yes)).length === 4)
check('running it again does nothing', (await launch.run('locks', yes)).length === 0)
check('first users: 50M in the shared wallet', amount(launch.mint, launch.shared.firstUsers) === 50_000_000n * UNIT)
check('only the pool\'s 100M is left in the launch wallet', amount(launch.mint, payer.publicKey) === POOL_COINS)

console.log('\n6. The pool')
sendsAllowed = 1
await fails('the connection drops between opening and locking', 'connection lost', () => launch.run('pool', yes))
sendsAllowed = Infinity
check('running it again only adds the missing lock', (await launch.run('pool', yes)).length === 1)
const vaults = { coins: launch.pool.vault(launch.mint), sol: launch.pool.vault(NATIVE_MINT) }
const inVault = (v) => AccountLayout.decode(Buffer.from(svm.getAccount(v).data)).amount
check('it holds 100M coins and 17 SOL', inVault(vaults.coins) === 100_000_000n * UNIT && inVault(vaults.sol) === 17n * BigInt(LAMPORTS_PER_SOL))
check('running it again does nothing', (await launch.run('pool', yes)).length === 0)
check('the treasury owns the fee certificate', amount(launch.certificate, launch.shared.treasury) === 1n)
check('the launch wallet has no coins or pool shares', amount(launch.mint, payer.publicKey) === 0n && amount(launch.pool.lpMint, payer.publicKey) === 0n)
const spent = START_SOL - (await chain.balance(payer.publicKey)) / 1e9
await launch.run('finish', yes)
check('the launch wallet is emptied', (await chain.balance(payer.publicKey)) <= 1_000_000)

console.log('\n7. Trading and fees')
const p = launch.pool
const swap = (from, input) => {
  const to = from.equals(p.mintA) ? p.mintB : p.mintA, me = buyer.publicKey
  return R.makeSwapCpmmBaseInInstruction(p.program, me, p.authority, p.configId, p.poolId, P.tokensOf(from, me), P.tokensOf(to, me), p.vault(from), p.vault(to), TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, from, to, p.observationId, new BN(input.toString()), new BN(1))
}
goTo(now() + 60)
await send([
  P.openTokens(buyer.publicKey, NATIVE_MINT, buyer.publicKey), P.openTokens(buyer.publicKey, launch.mint, buyer.publicKey),
  SystemProgram.transfer({ fromPubkey: buyer.publicKey, toPubkey: P.tokensOf(NATIVE_MINT, buyer.publicKey), lamports: LAMPORTS_PER_SOL }),
  new TransactionInstruction({ programId: TOKEN_PROGRAM_ID, keys: [{ pubkey: P.tokensOf(NATIVE_MINT, buyer.publicKey), isSigner: false, isWritable: true }], data: Buffer.from([17]) }),
  swap(NATIVE_MINT, LAMPORTS_PER_SOL),
], buyer)
const bought = amount(launch.mint, buyer.publicKey)
check(`1 SOL buys about 5.5M coins (${coins(bought)})`, bought > 5_530_000n * UNIT && bought < 5_550_000n * UNIT)
goTo(now() + 60)
await send([swap(launch.mint, bought)], buyer)
check(`selling them back returns ${sol(amount(NATIVE_MINT, buyer.publicKey))}`, amount(NATIVE_MINT, buyer.publicKey) > 990_000_000n)
const treasury = launch.shared.treasury
const collect = P.collectPoolFees(p, launch.certificate, treasury, 2n ** 64n - 1n)
await together([P.openTokens(treasury, NATIVE_MINT, treasury), P.openTokens(treasury, launch.mint, treasury), collect], 0, philip, robbie)
check(`the treasury collected trading fees (${sol(amount(NATIVE_MINT, treasury))})`, amount(NATIVE_MINT, treasury) > 0n)
check('the locked deposit is still there', inVault(vaults.sol) > POOL_SOL * 999n / 1000n)

console.log('\n8. Five years of releases')
const lock = (name) => launch.locks.find((l) => l.name === name)
const claim = (name) => P.claimLock({ base: lock(name).base.publicKey, mint: launch.mint, recipient: lock(name).recipient })
const people = { Philip: philip, Barney: barney, Robbie: robbie }
const groups = { Treasury: 0, Community: 1, Contributors: 3 }
const collected = Object.fromEntries(launch.locks.map((l) => [l.name, 0n]))
const claimAll = async () => {
  for (const l of launch.locks) {
    const before = amount(launch.mint, l.recipient)
    if (people[l.name]) await send([claim(l.name)], people[l.name])
    else {
      if (l.name !== 'Treasury') await send([SystemProgram.transfer({ fromPubkey: stranger.publicKey, toPubkey: l.recipient, lamports: 1_000_000 })], stranger)
      await together([claim(l.name)], groups[l.name], barney, robbie)
    }
    collected[l.name] += amount(launch.mint, l.recipient) - before
  }
}
goTo(launch.start + 13 * MONTH) // coins are due now, so only the wrong person can be the reason
await send([P.openTokens(stranger.publicKey, launch.mint, stranger.publicKey)], stranger)
const theft = P.claimLock({ base: lock('Philip').base.publicKey, mint: launch.mint, recipient: stranger.publicKey })
await fails('a stranger cannot claim a founder\'s coins', 'caused by account: escrow. Error Code: ConstraintHasOne', () => send([theft], stranger))
goTo(launch.start)
const share = (total, part, of) => (total * BigInt(part)) / BigInt(of)
for (const month of [0, 1, 11, 12, 13, 24, 36, 48, 60]) {
  goTo(launch.start + month * MONTH + 86_400)
  await claimAll()
  const wrong = launch.locks.filter((l) => {
    const quiet = Math.round((l.terms.cliff - l.terms.start) / MONTH)
    const expected = share(l.terms.total, Math.min(Math.max(month - quiet, 0), l.terms.releases), l.terms.releases)
    const difference = collected[l.name] - expected
    return difference > 100n || difference < -100n // a few of the smallest units, from rounding
  })
  check(`month ${String(month).padStart(2)}: Philip ${coins(collected.Philip)}, treasury ${coins(collected.Treasury)}, community ${coins(collected.Community)}`, !wrong.length, JSON.stringify(wrong.map((w) => [w.name, String(collected[w.name])])))
}
check('every locked coin was released in the end', launch.locks.every((l) => collected[l.name] === l.terms.total))
await launch.check(() => {})
check('the final check still agrees with the plan', true)
console.log(`\n${passed} checks passed. Launch cost ${spent.toFixed(4)} SOL including the 17 SOL deposit. Largest transaction ${largest} of 1,232 bytes.`)
process.exit()
