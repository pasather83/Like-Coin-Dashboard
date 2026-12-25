import { useCallback, useState } from 'react'
import { useLoad } from '../hooks/useLoad'
import { fetchHistory, RANGES } from '../services/market'
import { count, price, usd } from '../utils/number'
import { Change } from './Change'
import { PriceChart } from './PriceChart'
import { Stat } from './Stat'

export const TokenMarket = ({ token }) => {
  const [range, setRange] = useState('7D')
  const load = useCallback((signal) => fetchHistory(token.id, range, signal), [token.id, range])
  const { data: points, error, retry } = useLoad(load)
  const day = token.stats24h || {}

  return (
    <section className="panel">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="heading">{token.name}</h2>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums">{price(token.usdPrice)}</p>
          <p className="text-sm"><Change value={day.priceChange} /> <span className="muted">in 24 hours</span></p>
        </div>
        <div className="flex gap-1" role="group" aria-label="Chart range">
          {Object.keys(RANGES).map((r) => (
            <button key={r} className="chip" aria-pressed={r === range} onClick={() => setRange(r)}>{r}</button>
          ))}
        </div>
      </div>
      <div className="mt-4 min-h-64 sm:min-h-80">
        {points?.length > 1
          ? <PriceChart points={points} label={token.symbol} />
          : (
            <div className="muted grid min-h-64 place-content-center justify-items-center gap-3">
              <p>{error ? 'Price history is busy right now.' : points ? 'No price history yet.' : 'Loading price history…'}</p>
              {error && <button className="chip bg-(--raised) px-4" onClick={retry}>Try again</button>}
            </div>
          )}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-(--line) pt-4 sm:grid-cols-4">
        <Stat label="Market cap">{usd(token.mcap)}</Stat>
        <Stat label="Liquidity">{usd(token.liquidity)}</Stat>
        <Stat label="24h buys / sells">{count(day.numBuys)} / {count(day.numSells)}</Stat>
        <Stat label="Holders">{count(token.holderCount)}</Stat>
      </dl>
    </section>
  )
}
