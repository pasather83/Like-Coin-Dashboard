// Creates the Gladtip token: fixed supply, minting permanently off, no freezing.
//
//   Rehearse:  node scripts/launch-token.mjs --keypair <file> --uri <token.json address>
//   Send it:   add --send            (mainnet also needs --network mainnet-beta --rpc <address>)
//
// Without --send nothing is created: Solana only simulates the transaction.
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { parseArgs } from 'node:util'
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction, clusterApiUrl, sendAndConfirmTransaction } from '@solana/web3.js'
import {
  AuthorityType, MINT_SIZE, TOKEN_PROGRAM_ID, createAssociatedTokenAccountInstruction, createInitializeMint2Instruction,
  createMintToInstruction, createSetAuthorityInstruction, getAssociatedTokenAddressSync, getMint,
} from '@solana/spl-token'

const NAME = 'Gladtip'
const SYMBOL = 'GLADTIP'
const DECIMALS = 9
const SUPPLY = 1_000_000_000n
const METADATA_PROGRAM = new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s')

const { values: args } = parseArgs({
  options: {
    network: { type: 'string', default: 'devnet' },
    keypair: { type: 'string' },
    uri: { type: 'string' },
    rpc: { type: 'string' },
    send: { type: 'boolean', default: false },
  },
})
const stop = (message) => { console.error(`Stopped: ${message}`); process.exit(1) }

const mainnet = args.network === 'mainnet-beta'
if (!mainnet && args.network !== 'devnet') stop('--network must be devnet or mainnet-beta.')
if (!args.keypair || !args.uri) stop('--keypair and --uri are both required.')
if (mainnet && !args.rpc) stop('mainnet needs --rpc.')

const details = await fetch(args.uri).then((r) => (r.ok ? r.json() : null)).catch(() => null)
if (details?.name !== NAME || details?.symbol !== SYMBOL) stop(`${args.uri} did not return the ${NAME} token details.`)
const image = await fetch(details.image, { method: 'HEAD' }).catch(() => null)
if (!image?.ok || !image.headers.get('content-type')?.startsWith('image/')) stop('the token image does not load.')

const text = (value) => {
  const bytes = Buffer.from(value, 'utf8')
  const size = Buffer.alloc(4)
  size.writeUInt32LE(bytes.length)
  return Buffer.concat([size, bytes])
}

// Metaplex "CreateMetadataAccountV3": gives the token its name, symbol and image.
const createMetadata = (mint, owner) => {
  const [metadata] = PublicKey.findProgramAddressSync([Buffer.from('metadata'), METADATA_PROGRAM.toBuffer(), mint.toBuffer()], METADATA_PROGRAM)
  return new TransactionInstruction({
    programId: METADATA_PROGRAM,
    keys: [
      { pubkey: metadata, isSigner: false, isWritable: true },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: owner, isSigner: true, isWritable: false },
      { pubkey: owner, isSigner: true, isWritable: true },
      { pubkey: owner, isSigner: true, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.concat([
      Buffer.from([33]), text(NAME), text(SYMBOL), text(args.uri),
      Buffer.from([0, 0]), // no royalty
      Buffer.from([0, 0, 0]), // no creators, collection or uses
      Buffer.from([1, 0]), // details can be updated later; no collection details
    ]),
  })
}

const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(args.keypair, 'utf8'))))
const owner = payer.publicKey
const mint = Keypair.generate()
const holding = getAssociatedTokenAddressSync(mint.publicKey, owner)
const connection = new Connection(args.rpc || clusterApiUrl('devnet'), 'confirmed')
const units = SUPPLY * 10n ** BigInt(DECIMALS)

// One transaction, so either every step happens or none does.
const transaction = new Transaction().add(
  SystemProgram.createAccount({
    fromPubkey: owner, newAccountPubkey: mint.publicKey, space: MINT_SIZE,
    lamports: await connection.getMinimumBalanceForRentExemption(MINT_SIZE), programId: TOKEN_PROGRAM_ID,
  }),
  createInitializeMint2Instruction(mint.publicKey, DECIMALS, owner, null),
  createMetadata(mint.publicKey, owner),
  createAssociatedTokenAccountInstruction(owner, holding, owner, mint.publicKey),
  createMintToInstruction(mint.publicKey, holding, owner, units),
  createSetAuthorityInstruction(mint.publicKey, owner, AuthorityType.MintTokens, null),
)

transaction.feePayer = owner

const before = await connection.getBalance(owner)
console.log(`Network:  ${args.network}\nWallet:   ${owner.toBase58()} (${before / 1e9} SOL)\nToken:    ${NAME} (${SYMBOL}), ${SUPPLY.toLocaleString('en-US')} coins, minting then turned off for good`)

const rehearsal = await connection.simulateTransaction(transaction, [payer, mint])
if (rehearsal.value.err) stop(`Solana would reject this: ${JSON.stringify(rehearsal.value.err)}\n${(rehearsal.value.logs || []).slice(-5).join('\n')}`)
console.log('Rehearsal passed.')
if (!args.send) {
  console.log('Nothing was created. Add --send to create it.')
  process.exit()
}

if (mainnet) {
  const input = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await input.question('This spends real SOL and cannot be undone. Type LAUNCH GLADTIP to continue: ')
  input.close()
  if (answer !== 'LAUNCH GLADTIP') stop('not confirmed, nothing was created.')
}

const signature = await sendAndConfirmTransaction(connection, transaction, [payer, mint])
const result = await getMint(connection, mint.publicKey)
if (result.supply !== units || result.mintAuthority || result.freezeAuthority) stop('the token was created but its settings are not as expected. Check it before using it.')
const cost = (before - (await connection.getBalance(owner))) / 1e9
console.log(`Created:  ${mint.publicKey.toBase58()}\nCost:     ${cost} SOL\nDetails:  https://explorer.solana.com/tx/${signature}${mainnet ? '' : '?cluster=devnet'}`)
