// Downloads the real mainnet programs and settings used by the local rehearsal. Reads only.
import { mkdirSync, writeFileSync } from 'node:fs'
import * as squads from '@sqds/multisig'
import { Connection, PublicKey, clusterApiUrl } from '@solana/web3.js'
import { NATIVE_MINT } from '@solana/spl-token'
import * as P from './programs.mjs'

const connection = new Connection(process.env.GLADTIP_RPC || clusterApiUrl('mainnet-beta'), 'confirmed')
const R = P.RAYDIUM['mainnet-beta']
mkdirSync('test-programs', { recursive: true })
const programs = { lock: P.LOCK_PROGRAM, metadata: P.METADATA_PROGRAM, squads: squads.PROGRAM_ID, pool: R.CREATE_CPMM_POOL_PROGRAM, poolLock: R.LOCK_CPMM_PROGRAM }
await Promise.all(Object.entries(programs).map(async ([name, id]) => {
  const program = await connection.getAccountInfo(id)
  const code = await connection.getAccountInfo(new PublicKey(program.data.subarray(4, 36)))
  writeFileSync(`test-programs/${name}.so`, code.data.subarray(45))
  console.log(name, id.toBase58(), code.data.length - 45, 'bytes')
}))
const [squadsConfig] = squads.getProgramConfigPda({})
const treasury = squads.accounts.ProgramConfig.fromAccountInfo(await connection.getAccountInfo(squadsConfig))[0].treasury
const settings = [squadsConfig, treasury, P.poolFor(R, squadsConfig, squadsConfig).configId, R.CREATE_CPMM_POOL_FEE_ACC, NATIVE_MINT]
const found = await connection.getMultipleAccountsInfo(settings)
writeFileSync('test-programs/accounts.json', JSON.stringify(settings.flatMap((address, i) => found[i] ? [{
  address: address.toBase58(), owner: found[i].owner.toBase58(), lamports: found[i].lamports, data: found[i].data.toString('base64'),
}] : [])))
console.log('settings', found.map((f) => Boolean(f)).join(' '))
process.exit()
