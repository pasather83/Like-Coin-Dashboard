// Launches Gladtip one step at a time. Every step only simulates unless you add --send.
//
//   node launch.mjs new-wallet          makes the launch wallet file
//   node launch.mjs check               shows every address and what is done (changes nothing)
//   node launch.mjs treasury|token|locks|pool|finish [--send]
//
// The plan is read from plan.json. Mainnet also needs GLADTIP_RPC set to a private Solana connection.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { parseArgs } from 'node:util'
import { Connection, Keypair, SYSVAR_CLOCK_PUBKEY, clusterApiUrl, sendAndConfirmTransaction } from '@solana/web3.js'
import { NAME, SYMBOL, Stop, makeLaunch } from './steps.mjs'

const GENESIS = { devnet: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG', 'mainnet-beta': '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d' }
const fail = (message) => { console.error(`\nStopped: ${message}`); process.exit(1) }
const { values: args, positionals: [command] } = parseArgs({ allowPositionals: true, options: { send: { type: 'boolean', default: false }, plan: { type: 'string', default: 'plan.json' } } })
if (!command) fail('say which step: new-wallet, check, treasury, token, locks, pool or finish.')
if (!existsSync(args.plan)) fail(`${args.plan} is missing. Copy plan.example.json and fill it in.`)
const plan = JSON.parse(readFileSync(args.plan, 'utf8'))
if (!GENESIS[plan.network]) fail('network must be devnet or mainnet-beta.')
const mainnet = plan.network === 'mainnet-beta'

if (command === 'new-wallet') {
  if (existsSync(plan.launchWallet)) fail(`${plan.launchWallet} already exists and was left alone.`)
  const made = Keypair.generate()
  writeFileSync(plan.launchWallet, JSON.stringify([...made.secretKey]), { flag: 'wx', mode: 0o600 })
  console.log(`Launch wallet: ${made.publicKey.toBase58()}\nIts key is in ${plan.launchWallet}. Never share, photograph or upload that file.`)
  process.exit()
}
if (!existsSync(plan.launchWallet)) fail('there is no launch wallet yet. Run: node launch.mjs new-wallet')
if (mainnet && !process.env.GLADTIP_RPC) fail('mainnet needs GLADTIP_RPC set to a private Solana connection.')

const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(plan.launchWallet, 'utf8'))))
const connection = new Connection(process.env.GLADTIP_RPC || clusterApiUrl('devnet'), 'confirmed')
const chain = {
  account: (address) => connection.getAccountInfo(address),
  balance: (address) => connection.getBalance(address),
  rent: (size) => connection.getMinimumBalanceForRentExemption(size),
  now: async () => Number((await connection.getAccountInfo(SYSVAR_CLOCK_PUBKEY)).data.readBigInt64LE(32)),
  pause: (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000)),
  simulate: async (t, signers) => {
    const { err, logs } = (await connection.simulateTransaction(t, signers)).value
    return { err: err && JSON.stringify(err), logs }
  },
  send: (t, signers) => sendAndConfirmTransaction(connection, t, signers),
  checkDetails: async (uri) => {
    const d = await fetch(uri).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    if (d?.name !== NAME || d?.symbol !== SYMBOL) throw new Stop(`${uri} did not return the ${NAME} token details.`)
    const image = await fetch(d.image, { method: 'HEAD' }).catch(() => null)
    if (!image?.ok || !image.headers.get('content-type')?.startsWith('image/')) throw new Stop('the token image does not load.')
    if (mainnet && /vercel\.app|like-?coin/i.test(JSON.stringify(d))) throw new Stop('the token details still point to the old hosting address.')
  },
}
const confirm = async (phrase) => {
  if (!mainnet) return true
  const input = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await input.question(`\nThis is the real network. It spends real SOL and cannot be undone.\nCheck every address above, then type ${phrase} to continue: `)
  input.close()
  return answer.trim() === phrase
}

try {
  if ((await connection.getGenesisHash()) !== GENESIS[plan.network]) fail(`the Solana connection is not ${plan.network}.`)
  console.log(mainnet ? '*** MAINNET: REAL MONEY ***' : 'Devnet: test coins only')
  const launch = makeLaunch({ plan, payer, network: plan.network, chain, priorityFee: mainnet ? 100_000 : 0 })
  if (command === 'check') await launch.check(console.log)
  else await launch.run(command, { send: args.send, confirm, log: console.log })
} catch (error) {
  // Connection errors can contain the private connection address, so it is removed.
  const text = String(error.message).replaceAll(process.env.GLADTIP_RPC || '\0', '[connection]')
  fail(error instanceof Stop ? text : `${text}\nIf something was being sent, run "check" to see what happened before trying again.`)
}
process.exit()
