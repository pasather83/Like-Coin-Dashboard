// Rehearses the founder lock on Devnet with Jupiter Lock. It has no mainnet option on purpose.
// The planned schedule is squeezed so one "month" lasts 5 seconds:
// nothing for 12 months, then 36 equal monthly releases. Nobody can cancel or redirect it.
//
//   node scripts/rehearse-lock.mjs --keypair <file> [--send]
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { Connection, Keypair, PublicKey, SystemProgram, SYSVAR_CLOCK_PUBKEY, Transaction, TransactionInstruction, clusterApiUrl, sendAndConfirmTransaction } from '@solana/web3.js'
import { TOKEN_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from '@solana/spl-token'

const LOCK_PROGRAM = new PublicKey('LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn')
const MEMO_PROGRAM = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')
const TEST_MINT = new PublicKey('3wbHHph78KM1ZGVb1J9fkEcfbc2pX7PvMRyixWyDV8pp')
const COINS = 120_000_000n // the largest founder share
const UNIT = 10n ** 9n
const MONTH = 5 // seconds
const CLIFF_MONTHS = 12
const RELEASES = 36
const NOBODY = 0
const SENDER_ONLY = 1
const NOT_PERMITTED = 6005

const { values: args } = parseArgs({ options: { keypair: { type: 'string' }, send: { type: 'boolean', default: false } } })
const stop = (message) => { console.error(`Stopped: ${message}`); process.exit(1) }
if (!args.keypair) stop('--keypair is required.')

const load = (file) => Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(file, 'utf8'))))
const sender = load(args.keypair)
const founderFile = join(dirname(args.keypair), 'test-founder.json')
if (!existsSync(founderFile)) writeFileSync(founderFile, JSON.stringify([...Keypair.generate().secretKey]))
const founder = load(founderFile)

const connection = new Connection(clusterApiUrl('devnet'), 'confirmed')
const total = COINS * UNIT
const perRelease = total / BigInt(RELEASES)
const base = Keypair.generate()
const pda = (...seeds) => PublicKey.findProgramAddressSync(seeds, LOCK_PROGRAM)[0]
const escrow = pda(Buffer.from('escrow'), base.publicKey.toBuffer())
const events = pda(Buffer.from('__event_authority'))
const escrowTokens = getAssociatedTokenAddressSync(TEST_MINT, escrow, true)
const senderTokens = getAssociatedTokenAddressSync(TEST_MINT, sender.publicKey)
const founderTokens = getAssociatedTokenAddressSync(TEST_MINT, founder.publicKey)

const key = (pubkey, flags = '') => ({ pubkey, isSigner: flags.includes('s'), isWritable: flags.includes('w') })
const u64 = (value) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(value)); return b }
const call = (discriminator, keys, ...data) => new TransactionInstruction({
  programId: LOCK_PROGRAM, keys: [...keys, key(events), key(LOCK_PROGRAM)], data: Buffer.concat([Buffer.from(discriminator), ...data]),
})

const createLock = (start, control = NOBODY) => [
  createAssociatedTokenAccountIdempotentInstruction(sender.publicKey, escrowTokens, escrow, TEST_MINT),
  createAssociatedTokenAccountIdempotentInstruction(sender.publicKey, founderTokens, founder.publicKey, TEST_MINT),
  call([23, 100, 197, 94, 222, 153, 38, 90], [
    key(base.publicKey, 'sw'), key(escrow, 'w'), key(escrowTokens, 'w'), key(sender.publicKey, 'sw'), key(senderTokens, 'w'),
    key(founder.publicKey), key(TOKEN_PROGRAM_ID), key(SystemProgram.programId),
  ],
  u64(start), u64(start + CLIFF_MONTHS * MONTH), u64(MONTH),
  u64(total - perRelease * BigInt(RELEASES)), // the few smallest units that do not divide evenly
  u64(perRelease), u64(RELEASES), Buffer.from([control, control])),
]
const claim = () => call([62, 198, 214, 193, 213, 159, 108, 210], [
  key(escrow, 'w'), key(escrowTokens, 'w'), key(founder.publicKey, 'sw'), key(founderTokens, 'w'), key(TOKEN_PROGRAM_ID),
], u64(2n ** 64n - 1n))
const cancel = (who) => call([217, 233, 13, 3, 143, 101, 53, 201], [
  key(escrow, 'w'), key(TEST_MINT, 'w'), key(escrowTokens, 'w'), key(senderTokens, 'w'), key(founderTokens, 'w'), key(sender.publicKey, 'w'),
  key(who, 'sw'), key(MEMO_PROGRAM), key(TOKEN_PROGRAM_ID),
], Buffer.from([0]))
const redirect = (who) => call([26, 242, 127, 255, 237, 109, 47, 206], [
  key(escrow, 'w'), key(LOCK_PROGRAM), key(who, 'sw'), key(SystemProgram.programId),
], sender.publicKey.toBuffer(), Buffer.from([0]))

const build = (instructions) => { const t = new Transaction().add(...instructions); t.feePayer = sender.publicKey; return t }
const simulate = async (instructions, accounts) => (await connection.simulateTransaction(build(instructions), undefined, accounts)).value
const send = (instructions, ...signers) => sendAndConfirmTransaction(connection, build(instructions), [sender, ...signers])
const clock = async () => Number((await connection.getAccountInfo(SYSVAR_CLOCK_PUBKEY)).data.readBigInt64LE(32))
const balance = async (account) => BigInt((await connection.getTokenAccountBalance(account)).value.amount)
const show = (units) => `${(Number(units / 10n ** 6n) / 1000).toLocaleString('en-US')} GLADTIP`
const sleep = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))
const check = (label, passed) => { if (!passed) stop(`${label}: FAILED`); console.log(`PASS  ${label}`) }
const refused = (result, index) => result.err?.InstructionError?.[0] === index && result.err.InstructionError[1]?.Custom === NOT_PERMITTED

// Uses the real program in simulation, so a mistake shows up before any coins move.
const now = await clock()
const amountIn = (result, i) => Buffer.from(result.accounts[i].data[0], 'base64').readBigUInt64LE(64)
const held = await connection.getTokenAccountBalance(founderTokens).then((b) => BigInt(b.value.amount), () => 0n)
console.log(`Devnet: locking ${show(total)} for test founder ${founder.publicKey.toBase58()}`)

const early = await simulate([...createLock(now + 60), claim()], [escrowTokens, founderTokens])
if (early.err) stop(`Solana would reject the lock: ${JSON.stringify(early.err)}\n${(early.logs || []).slice(-6).join('\n')}`)
check('all coins go into the lock', amountIn(early, 0) === total)
check('claiming early releases nothing', amountIn(early, 1) === held)
// Control: the same calls must work on a lock that allows them, or a refusal below proves nothing.
const loose = createLock(now + 60, SENDER_ONLY)
check('control: a cancellable lock can be cancelled', !(await simulate([...loose, cancel(sender.publicKey)])).err)
check('control: a changeable lock can be redirected', !(await simulate([...loose, redirect(sender.publicKey)])).err)
const steps = createLock(now + 60)
check('the sender cannot cancel it', refused(await simulate([...steps, cancel(sender.publicKey)]), steps.length))
check('the founder cannot cancel it', refused(await simulate([...steps, cancel(founder.publicKey)]), steps.length))
check('the sender cannot redirect it', refused(await simulate([...steps, redirect(sender.publicKey)]), steps.length))
check('the founder cannot redirect it', refused(await simulate([...steps, redirect(founder.publicKey)]), steps.length))
if (!args.send) {
  console.log('Simulation passed. Nothing was locked. Add --send to run it for real on Devnet (about 5 minutes).')
  process.exit()
}

const start = await clock()
const cliff = start + CLIFF_MONTHS * MONTH
console.log(`Locked: https://explorer.solana.com/tx/${await send(createLock(start), base)}?cluster=devnet`)
check('the lock holds every coin', (await balance(escrowTokens)) === total)

await send([claim()], founder)
if ((await clock()) < cliff) check('month 1-12: a real claim released nothing', (await balance(founderTokens)) === held)

const claimAt = async (month) => {
  while ((await clock()) < start + month * MONTH) await sleep(2)
  await send([claim()], founder)
  const received = (await balance(founderTokens)) - held
  console.log(`month ${month}: founder has received ${show(received)}`)
  return received
}
const partway = await claimAt(CLIFF_MONTHS + 6)
check('part-way: some coins released, most still locked', partway >= perRelease * 6n && partway < total)
check('at the end: every coin released', (await claimAt(CLIFF_MONTHS + RELEASES)) === total)
check('the lock is empty', (await balance(escrowTokens)) === 0n)
console.log('Founder lock rehearsal complete.')
