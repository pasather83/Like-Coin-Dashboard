import { IS_MAINNET, explorerUrl } from '../config'
import { useLoad } from '../hooks/useLoad'
import { fetchPool } from '../services/swap'
import { coins, count } from '../utils/number'
import { Stat } from './Stat'

export const PoolCard = () => {
  const { data: pool, error } = useLoad(fetchPool, 60_000)
  return (
    <section className="panel">
      <h2 className="heading">{IS_MAINNET ? 'The trading pool' : 'The test pool'}</h2>
      {!pool ? <p className="muted mt-2">{error ? 'Pool details are unavailable right now.' : 'Loading…'}</p> : (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-4">
            <Stat label="1 SOL is worth">{count(pool.perSol)} GLADTIP</Stat>
            <Stat label="Pool fee">{pool.feePercent.toFixed(2)}%</Stat>
            <Stat label="GLADTIP in pool">{count(pool.coins)}</Stat>
            <Stat label="SOL in pool">{coins(pool.sol)}</Stat>
            <Stat label="Locked for good">{pool.locked.toFixed(0)}%</Stat>
          </dl>
          <p className="muted mt-4 text-sm">Buying raises the price and selling lowers it. The less SOL in the pool, the bigger the jump.</p>
          <a className="mt-2 inline-block text-sm underline" href={explorerUrl('address', pool.id)} target="_blank" rel="noreferrer">See the pool on Solana</a>
        </>
      )}
    </section>
  )
}
