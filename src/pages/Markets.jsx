import { useState } from 'react'
import { MarketTable } from '../components/MarketTable'
import { TokenMarket } from '../components/TokenMarket'

export const Markets = ({ market }) => {
  const [selected, setSelected] = useState(null)
  const { data: tokens, error } = market
  const token = tokens?.find((t) => t.id === selected) || tokens?.[0]

  return (
    <>
      <div>
        <h1 className="page-title">Solana markets</h1>
        <p className="muted mt-1">Live prices for well-known Solana tokens. Gladtip is not trading yet, so it is not in this list.</p>
      </div>
      {token && <TokenMarket token={token} />}
      <section className="panel">
        {tokens
          ? <MarketTable tokens={tokens} selected={token?.id} onSelect={(id) => { setSelected(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
          : <p className="muted">{error ? 'Market data is unavailable right now. It will retry shortly.' : 'Loading markets…'}</p>}
        <p className="muted mt-4 text-sm">Prices from Jupiter, updated every 30 seconds. Charts from GeckoTerminal. For information only, not a recommendation.</p>
      </section>
    </>
  )
}
