// The launch itself: what each step does, and every check around it.
// Every address is worked out in advance from the launch wallet, so running a step twice can never do it twice.
import { createHmac } from 'node:crypto'
import * as squads from '@sqds/multisig'
import { ComputeBudgetProgram, Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js'
import {
  AccountLayout, AuthorityType, MINT_SIZE, MintLayout, NATIVE_MINT, TOKEN_PROGRAM_ID, createInitializeMint2Instruction,
  createMintToInstruction, createSetAuthorityInstruction, createTransferCheckedInstruction,
} from '@solana/spl-token'
import * as P from './programs.mjs'

export const NAME = 'Gladtip'
export const SYMBOL = 'GLADTIP'
const DECIMALS = 9
export const UNIT = 10n ** 9n
const M = 1_000_000n * UNIT
const SOL = 1_000_000_000n
const SUPPLY = 1000n * M
const DAY = 86_400
export const MONTH = 2_629_800 // one twelfth of 365.25 days, in seconds

// The split the founders agreed. Changing it means changing this file, which should mean another review.
const FOUNDERS = { Philip: 120n * M, Barney: 40n * M, Robbie: 40n * M }
export const POOL_COINS = 100n * M
export const POOL_SOL = 17n * SOL
const FIRST_USERS = 50n * M
const TEST_MONEY = SOL / 100n // sent to the treasury for the founders' two test payments
const WALLETS = { treasury: 0, community: 1, firstUsers: 2, contributors: 3 }

// Never to be used: the wallet whose key was exposed, and the Devnet test wallet.
export const BANNED = ['5oCBDGRTDLMpu6yGA8Gst9mtjjQRjEFu6sCnmyW1cYUd', 'AAcdEvhUqJfveGJWhpDR8XfqwaDZ82CFq4gJQZPfevp1']

export class Stop extends Error {}
const stop = (message) => { throw new Stop(message) }
const need = (condition, message) => { if (!condition) stop(message) }
export const coins = (units) => `${(Number(units / 10n ** 6n) / 1000).toLocaleString('en-US')} ${SYMBOL}`
export const sol = (lamports) => `${Number(lamports) / 1e9} SOL`
const date = (seconds) => new Date(Number(seconds) * 1000).toISOString().slice(0, 10)

export const readPlan = (plan, launchWallet, mainnet) => {
  const names = Object.keys(FOUNDERS)
  need(plan.founders && names.every((n) => plan.founders[n]) && Object.keys(plan.founders).length === names.length, `the plan must list exactly these founders: ${names.join(', ')}.`)
  const founders = names.map((name) => {
    let wallet
    try { wallet = new PublicKey(plan.founders[name]) } catch { stop(`${name}'s wallet address is not valid.`) }
    need(PublicKey.isOnCurve(wallet.toBytes()), `${name}'s address is not a personal wallet.`)
    return { name, wallet, coins: FOUNDERS[name] }
  })
  const all = [launchWallet, ...founders.map((f) => f.wallet)].map((k) => k.toBase58())
  need(new Set(all).size === all.length, 'the launch wallet and the three founder wallets must all be different.')
  need(!all.some((k) => BANNED.includes(k)), 'the plan uses a wallet that is banned from launch (exposed or test wallet).')
  need(/^\d{4}-\d{2}-\d{2}$/.test(plan.startDate || ''), 'startDate must look like 2027-01-31.')
  const start = Date.parse(`${plan.startDate}T00:00:00Z`) / 1000
  need(Number.isInteger(start) && date(start) === plan.startDate, 'startDate is not a real date.')
  need(/^https:\/\//.test(plan.tokenDetails || ''), 'tokenDetails must be an https address.')
  if (mainnet) {
    need(!/vercel\.app|like-?coin/i.test(plan.tokenDetails), 'tokenDetails must use the final Gladtip domain, not the old hosting address.')
    need(plan.signedOff?.independentReview?.trim(), 'signedOff.independentReview is empty. Name the reviewer and date.')
    need(plan.signedOff?.lawyer?.trim(), 'signedOff.lawyer is empty. Name the lawyer and the date of the written go-ahead.')
  }
  return { founders, start, uri: plan.tokenDetails }
}

// chain: { account(address), rent(size), now(), balance(address), simulate(tx, signers), send(tx, signers) }
export const makeLaunch = ({ plan, payer, network, chain, priorityFee = 0 }) => {
  const me = payer.publicKey
  const raydium = P.RAYDIUM[network]
  const { founders, start, uri } = readPlan(plan, me, network === 'mainnet-beta')
  const derive = (label) => Keypair.fromSeed(createHmac('sha256', Buffer.from(payer.secretKey.subarray(0, 32))).update(`gladtip-launch/${network}/${label}`).digest())
  const mintKey = derive('mint'), groupKey = derive('treasury'), poolKey = derive('pool'), certificateKey = derive('certificate')
  const mint = mintKey.publicKey
  const [group] = squads.getMultisigPda({ createKey: groupKey.publicKey })
  const shared = Object.fromEntries(Object.entries(WALLETS).map(([name, index]) => [name, squads.getVaultPda({ multisigPda: group, index })[0]]))
  const pool = P.poolFor(raydium, mint, poolKey.publicKey)

  const schedule = (total, quietMonths, releases) => {
    const perRelease = total / BigInt(releases)
    return { total, start, cliff: start + quietMonths * MONTH, every: MONTH, atCliff: total - perRelease * BigInt(releases), perRelease, releases }
  }
  const locks = [
    ...founders.map((f) => ({ name: f.name, recipient: f.wallet, terms: schedule(f.coins, 12, 36), words: 'nothing for 12 months, then monthly for 36' })),
    { name: 'Treasury', recipient: shared.treasury, terms: schedule(200n * M, 0, 48), words: 'monthly for 48 months' },
    { name: 'Community', recipient: shared.community, terms: schedule(400n * M, 0, 60), words: 'monthly for 60 months' },
    { name: 'Contributors', recipient: shared.contributors, terms: schedule(50n * M, 12, 24), words: 'nothing for 12 months, then monthly for 24' },
  ].map((l) => ({ ...l, base: derive(`lock/${l.name}`) }))
  const planned = locks.reduce((sum, l) => sum + l.terms.total, FIRST_USERS + POOL_COINS)
  need(planned === SUPPLY, 'the shares do not add up to 1 billion coins.')

  const held = async (account, forMint, owner) => {
    const info = await chain.account(account)
    if (!info) return 0n
    const a = AccountLayout.decode(info.data)
    need(info.owner.equals(TOKEN_PROGRAM_ID) && a.mint.equals(forMint) && a.owner.equals(owner), `${account.toBase58()} is not the expected coin account.`)
    return a.amount
  }
  const heldBy = (forMint, owner) => held(P.tokensOf(forMint, owner), forMint, owner)

  // ---- done() answers "is this on Solana, exactly as planned?" and stops if something is there but wrong ----
  const groupDone = async () => {
    const info = await chain.account(group)
    if (!info) return false
    const [g] = squads.accounts.Multisig.fromAccountInfo(info)
    need(info.owner.equals(squads.PROGRAM_ID) && g.threshold === 2 && g.timeLock === 0 && g.configAuthority.equals(PublicKey.default)
      && g.members.length === 3 && founders.every((f) => g.members.some((m) => m.key.equals(f.wallet) && m.permissions.mask === 7)),
    'the shared wallet exists but its members or rules are not as planned.')
    return true
  }
  const proven = async () => {
    const info = await chain.account(group)
    if (!info) return []
    const [g] = squads.accounts.Multisig.fromAccountInfo(info)
    const seen = new Set()
    for (let i = 1n; i <= BigInt(g.transactionIndex.toString()) && i <= 50n; i++) {
      const found = await chain.account(squads.getProposalPda({ multisigPda: group, transactionIndex: i })[0])
      if (!found) continue
      const [proposal] = squads.accounts.Proposal.fromAccountInfo(found)
      if (proposal.status.__kind === 'Executed') for (const who of proposal.approved) seen.add(who.toBase58())
    }
    return founders.filter((f) => seen.has(f.wallet.toBase58())).map((f) => f.name)
  }
  const tokenDone = async () => {
    const info = await chain.account(mint)
    if (!info) return false
    const m = MintLayout.decode(info.data)
    need(info.owner.equals(TOKEN_PROGRAM_ID) && m.supply === SUPPLY && m.decimals === DECIMALS && !m.mintAuthorityOption && !m.freezeAuthorityOption, 'the token exists but its settings are not as planned.')
    const details = await chain.account(P.metadataOf(mint))
    need(details, 'the token exists without its name and image.')
    const d = P.readMetadata(details.data)
    need(d.mint.equals(mint) && d.name === NAME && d.symbol === SYMBOL && d.uri === uri && d.controller.equals(shared.treasury), 'the token name, image address or its controller is not as planned.')
    return true
  }
  const lockDone = async (l) => {
    const address = P.lockAddress(l.base.publicKey)
    const info = await chain.account(address)
    if (!info) return false
    const e = P.readLock(info.data), t = l.terms
    need(info.owner.equals(P.LOCK_PROGRAM) && e.recipient.equals(l.recipient) && e.mint.equals(mint) && e.sender.equals(me) && e.redirect === 0 && e.cancel === 0
      && e.cancelledAt === 0n && e.start === BigInt(t.start) && e.cliff === BigInt(t.cliff) && e.every === BigInt(t.every)
      && e.atCliff === t.atCliff && e.perRelease === t.perRelease && e.releases === BigInt(t.releases)
      && (await heldBy(mint, address)) + e.claimed >= t.total, `${l.name}'s lock exists but its terms are not as planned.`)
    return true
  }
  const poolOpen = async () => {
    const info = await chain.account(pool.poolId)
    if (!info) return false
    const p = P.readPool(info.data)
    need(info.owner.equals(pool.program) && p.configId.equals(pool.configId) && p.mintA.equals(pool.mintA) && p.mintB.equals(pool.mintB), 'the pool exists but is not as planned.')
    return true
  }
  const poolLocked = async () => (await heldBy(certificateKey.publicKey, shared.treasury)) === 1n && (await heldBy(pool.lpMint, me)) === 0n

  const poolConfig = async () => {
    const info = await chain.account(pool.configId)
    need(info?.owner.equals(pool.program), 'Raydium\'s fee settings were not found.')
    const c = P.readPoolConfig(info.data)
    need(!c.disabled && c.tradingFee === 0.0025, 'Raydium\'s 0.25% fee tier has changed. Check before going on.')
    need(c.createFee <= SOL / 5n, `Raydium now charges ${sol(c.createFee)} to open a pool. Check before going on.`)
    return c
  }
  const squadsFee = async () => {
    const [address] = squads.getProgramConfigPda({})
    const [c] = squads.accounts.ProgramConfig.fromAccountInfo(await chain.account(address))
    const fee = BigInt(c.multisigCreationFee.toString())
    need(fee <= SOL / 5n, `Squads now charges ${sol(fee)}. Check before going on.`)
    return { fee, treasury: c.treasury }
  }

  const steps = {
    treasury: {
      title: 'Create the shared 2-of-3 wallet', phrase: 'CREATE SHARED WALLET',
      before: async () => {
        for (const f of founders) {
          const info = await chain.account(f.wallet)
          need(!info || info.owner.equals(SystemProgram.programId), `${f.name}'s address is not an ordinary wallet.`)
        }
        need(BigInt(await chain.balance(me)) >= SOL / 20n + (await squadsFee()).fee, 'the launch wallet needs at least 0.05 SOL plus the Squads fee.')
      },
      describe: async () => [
        'Any 2 of these 3 wallets will control the shared wallets:', ...founders.map((f) => `  ${f.name.padEnd(8)} ${f.wallet.toBase58()}`),
        `Squads fee ${sol((await squadsFee()).fee)}. Also sends ${sol(TEST_MONEY)} to the treasury for test payments.`,
      ],
      jobs: [{
        name: 'shared wallet', done: groupDone, signers: [groupKey],
        build: async () => [
          squads.instructions.multisigCreateV2({
            createKey: groupKey.publicKey, creator: me, multisigPda: group, configAuthority: null, threshold: 2, timeLock: 0,
            members: founders.map((f) => ({ key: f.wallet, permissions: squads.types.Permissions.all() })), rentCollector: null, treasury: (await squadsFee()).treasury,
          }),
          SystemProgram.transfer({ fromPubkey: me, toPubkey: shared.treasury, lamports: TEST_MONEY }),
        ],
      }],
      after: ['Next: in Squads, the founders make two tiny test payments from the treasury.', 'Between them, all three must approve at least one. Nothing else runs until they have.'],
    },
    token: {
      title: 'Create the token', phrase: 'CREATE GLADTIP',
      before: async () => {
        need(await groupDone(), 'create the shared wallet first.')
        const ok = await proven()
        const missing = founders.filter((f) => !ok.includes(f.name)).map((f) => f.name)
        need(!missing.length, `${missing.join(' and ')} must approve a completed test payment in Squads first, to prove the wallet works.`)
        await chain.checkDetails?.(uri)
      },
      describe: async () => [`${coins(SUPPLY)}, minting and freezing off for good.`, `Token:   ${mint.toBase58()}`, `Details: ${uri}`, 'The treasury, not the launch wallet, will control the name and image.'],
      jobs: [{
        name: 'token', done: tokenDone, signers: [mintKey],
        build: async () => [
          SystemProgram.createAccount({ fromPubkey: me, newAccountPubkey: mint, space: MINT_SIZE, lamports: await chain.rent(MINT_SIZE), programId: TOKEN_PROGRAM_ID }),
          createInitializeMint2Instruction(mint, DECIMALS, me, null),
          P.createMetadata({ mint, payer: me, controller: shared.treasury, name: NAME, symbol: SYMBOL, uri }),
          P.openTokens(me, mint, me),
          createMintToInstruction(mint, P.tokensOf(mint, me), me, SUPPLY),
          createSetAuthorityInstruction(mint, me, AuthorityType.MintTokens, null),
        ],
      }],
      after: ['Next: run the locks step straight away. Until then the launch wallet holds every coin.'],
    },
    locks: {
      title: 'Lock the coins', phrase: 'LOCK FOREVER',
      before: async () => {
        need(await tokenDone(), 'create the token first.')
        const now = await chain.now()
        need(start >= now - DAY && start <= now + 30 * DAY, `startDate ${plan.startDate} must be between yesterday and 30 days from now.`)
      },
      describe: async () => [
        `Nobody will ever be able to cancel or redirect these. They start on ${date(start)}.`,
        ...locks.map((l) => `  ${l.name.padEnd(13)}${coins(l.terms.total).padStart(20)}  ${l.words}\n${' '.repeat(15)}to ${l.recipient.toBase58()}, first coins ${date(l.terms.cliff + MONTH)}, last ${date(l.terms.cliff + MONTH * l.terms.releases)}`),
        `Not locked: ${coins(FIRST_USERS)} for first users, sent to ${shared.firstUsers.toBase58()} (2 of 3 approvals).`,
      ],
      jobs: locks.map((l, i) => ({
        name: `${l.name} lock`, signers: [l.base],
        done: () => lockDone(l),
        build: async () => [
          ...P.createLock({ base: l.base.publicKey, mint, sender: me, recipient: l.recipient, terms: l.terms }),
          // Sent together with the last lock, so it cannot happen twice.
          ...(i === locks.length - 1 ? [
            P.openTokens(me, mint, shared.firstUsers),
            createTransferCheckedInstruction(P.tokensOf(mint, me), mint, P.tokensOf(mint, shared.firstUsers), me, FIRST_USERS, DECIMALS),
          ] : []),
        ],
      })),
      after: ['Next: publish every address (run "check" to list them) before opening the pool.'],
    },
    pool: {
      title: 'Open the trading pool, then lock it', phrase: 'OPEN POOL',
      before: async () => {
        for (const l of locks) need(await lockDone(l), 'finish the locks step first.')
        if (await poolOpen()) return
        need((await heldBy(mint, me)) >= POOL_COINS, 'the launch wallet does not hold the 100M coins for the pool.')
        const wanted = POOL_SOL + (await poolConfig()).createFee + SOL / 20n
        need(BigInt(await chain.balance(me)) >= wanted, `the launch wallet needs at least ${sol(wanted)}.`)
      },
      describe: async () => {
        const late = Math.floor(((await chain.now()) - start) / DAY)
        return [
          `Deposits ${coins(POOL_COINS)} and ${sol(POOL_SOL)}, plus Raydium's ${sol((await poolConfig()).createFee)} fee. Trading starts at once.`,
          'The deposit is then locked forever. Neither you nor anyone else can take it back.',
          `Pool: ${pool.poolId.toBase58()}`, 'The certificate that collects trading fees goes to the treasury.',
          ...(late > 1 ? [`NOTE: the founder locks started ${late} days ago, so they end less than 12 months after trading opens.`] : []),
        ]
      },
      jobs: [
        { name: 'pool', done: poolOpen, signers: [poolKey], build: async () => P.openPool(pool, me, POOL_COINS, POOL_SOL) },
        {
          name: 'pool lock', done: poolLocked, signers: [certificateKey], follows: true,
          build: async () => [P.lockPool(pool, me, certificateKey.publicKey, shared.treasury, await heldBy(pool.lpMint, me))],
        },
      ],
      after: ['If the lock did not finish, run this step again straight away. It will only do the missing part.'],
    },
    finish: {
      title: 'Empty the launch wallet', phrase: 'EMPTY LAUNCH WALLET',
      before: async () => { need((await poolOpen()) && (await poolLocked()), 'open and lock the pool first.') },
      describe: async () => [`Sends the SOL left over (${sol(await chain.balance(me))}, less about 0.001) to the treasury.`],
      jobs: [{
        name: 'leftover SOL', signers: [], done: async () => (await chain.balance(me)) <= 1_000_000, // Solana's minimum for a wallet, about 0.001 SOL, stays
        build: async () => [SystemProgram.transfer({ fromPubkey: me, toPubkey: shared.treasury, lamports: (await chain.balance(me)) - 1_000_000 })],
      }],
      after: ['The launch wallet has no job left. Keep its file until you have checked everything.'],
    },
  }

  const assemble = (instructions) => {
    const t = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }))
    if (priorityFee) t.add(ComputeBudgetProgram.setComputeUnitPrice({ microLamports: priorityFee }))
    t.add(...instructions)
    t.feePayer = me
    return t
  }
  const wait = async (job) => {
    for (let i = 0; i < 10; i++) { if (await job.done()) return true; await chain.pause?.(2) }
    return false
  }

  // Simulates by default. With send: true it asks for the phrase, sends one part at a time and checks each on Solana.
  const run = async (name, { send = false, confirm, log = () => {} } = {}) => {
    const step = steps[name]
    need(step, `unknown step "${name}".`)
    const waiting = []
    for (const job of step.jobs) if (!(await job.done())) waiting.push(job)
    if (!waiting.length) { log(`${step.title}: already done and as planned. Nothing to do.`); return [] }
    await step.before()
    log(`\n${step.title.toUpperCase()}`)
    for (const line of await step.describe()) log(line)
    log('')
    for (const job of waiting) {
      if (job.follows && waiting.length > 1) { log(`Simulated after sending: ${job.name}`); continue }
      const result = await chain.simulate(assemble(await job.build()), [payer, ...job.signers])
      if (result.err) stop(`Solana would reject the ${job.name}: ${result.err}\n${(result.logs || []).slice(-6).join('\n')}`)
      log(`Simulation passed: ${job.name}`)
    }
    if (!send) { log('Nothing was sent. Add --send to do it for real.'); return [] }
    need(await confirm(step.phrase), 'not confirmed, nothing was sent.')
    const sent = []
    for (const job of waiting) {
      const signature = await chain.send(assemble(await job.build()), [payer, ...job.signers])
      need(await wait(job), `the ${job.name} was sent but could not be confirmed as planned. Run "check" before anything else.`)
      log(`Done and checked: ${job.name}  ${signature}`)
      sent.push(signature)
    }
    for (const line of step.after) log(line)
    return sent
  }

  const check = async (log) => {
    const mark = async (label, address, done) => log(`${(await done()) ? 'DONE   ' : 'not yet'}  ${label.padEnd(16)} ${address.toBase58()}`)
    log(`Launch wallet: ${me.toBase58()} (${sol(await chain.balance(me))})\n`)
    await mark('Squads group', group, groupDone)
    const ok = await proven()
    for (const f of founders) log(`${ok.includes(f.name) ? 'PROVED ' : 'not yet'}  ${`${f.name}'s wallet`.padEnd(16)} ${f.wallet.toBase58()}`)
    await mark('Token', mint, tokenDone)
    for (const l of locks) await mark(`${l.name} lock`, P.lockAddress(l.base.publicKey), () => lockDone(l))
    await mark('Trading pool', pool.poolId, poolOpen)
    await mark('Pool lock', certificateKey.publicKey, async () => (await poolOpen()) && poolLocked())
    log('\nShared wallets (2 of 3 approvals):')
    for (const [name, address] of Object.entries(shared)) log(`         ${name.padEnd(16)} ${address.toBase58()}`)
  }
  return { run, check, proven, order: Object.keys(steps), mint, group, shared, pool, locks, founders, certificate: certificateKey.publicKey, heldBy, start, NATIVE_MINT }
}
