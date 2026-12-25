// Sends test GLADTIP on Devnet only. It has no mainnet option on purpose.
//
//   node scripts/send-test-tokens.mjs --keypair <file> --to <wallet address> --amount 1000 [--send]
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Connection, Keypair, PublicKey, Transaction, clusterApiUrl, sendAndConfirmTransaction } from '@solana/web3.js'
import { createAssociatedTokenAccountIdempotentInstruction, createTransferCheckedInstruction, getAssociatedTokenAddressSync } from '@solana/spl-token'

const TEST_MINT = new PublicKey('3wbHHph78KM1ZGVb1J9fkEcfbc2pX7PvMRyixWyDV8pp')
const DECIMALS = 9
const stop = (message) => { console.error(`Stopped: ${message}`); process.exit(1) }

const { values: args } = parseArgs({
  options: { keypair: { type: 'string' }, to: { type: 'string' }, amount: { type: 'string' }, send: { type: 'boolean', default: false } },
})
if (!args.keypair || !args.to || !/^[1-9]\d{0,8}$/.test(args.amount || '')) stop('--keypair, --to and a whole --amount are required.')

const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(args.keypair, 'utf8'))))
const to = new PublicKey(args.to)
if (!PublicKey.isOnCurve(to.toBytes())) stop('--to must be a personal wallet address.')

const connection = new Connection(clusterApiUrl('devnet'), 'confirmed')
const from = getAssociatedTokenAddressSync(TEST_MINT, payer.publicKey)
const target = getAssociatedTokenAddressSync(TEST_MINT, to)
const transaction = new Transaction().add(
  createAssociatedTokenAccountIdempotentInstruction(payer.publicKey, target, to, TEST_MINT),
  createTransferCheckedInstruction(from, TEST_MINT, target, payer.publicKey, BigInt(args.amount) * 10n ** BigInt(DECIMALS), DECIMALS),
)

console.log(`Devnet: ${Number(args.amount).toLocaleString('en-US')} test GLADTIP to ${to.toBase58()}`)
const rehearsal = await connection.simulateTransaction(transaction, [payer])
if (rehearsal.value.err) stop(`Solana would reject this: ${JSON.stringify(rehearsal.value.err)}`)
if (!args.send) {
  console.log('Rehearsal passed. Nothing was sent. Add --send to send it.')
  process.exit()
}
const signature = await sendAndConfirmTransaction(connection, transaction, [payer])
console.log(`Sent: https://explorer.solana.com/tx/${signature}?cluster=devnet`)
