import { useCallback } from 'react'
import { useConnection } from '@solana/wallet-adapter-react'
import { TokenMarket } from '../components/TokenMarket'
import { TokenSafety } from '../components/TokenSafety'
import { Stat } from '../components/Stat'
import { IS_MAINNET, TOKEN_MINT, explorerUrl } from '../config'
import { useLoad } from '../hooks/useLoad'
import { fetchHolders, shareOf } from '../services/holders'
import { fetchTokens } from '../services/market'
import { formatAmount } from '../utils/amount'
import { count, shorten } from '../utils/number'

const ADDRESS = TOKEN_MINT.toBase58()
const loadOwnMarket = async (signal) => (IS_MAINNET ? (await fetchTokens([ADDRESS], signal))[0] || null : null)

export const Token = ({ mint, mintError }) => {
  const { connection } = useConnection()
  const loadHolders = useCallback(() => fetchHolders(connection), [connection])
  const { data, error: holdersError } = useLoad(loadHolders)
  const { data: market } = useLoad(loadOwnMarket, 30_000)
  const holders = data?.holders
  const trading = Number.isFinite(market?.usdPrice)
  const holderCount = market?.holderCount ?? (data?.complete ? holders.length : null)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="" className="h-12 w-12" />
          <div>
            <h1 className="page-title">GLADTIP</h1>
            <a className="muted underline" href={explorerUrl('address', ADDRESS)} target="_blank" rel="noreferrer">{shorten(ADDRESS)}</a>
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          <Stat label="Status">{trading ? 'Trading' : IS_MAINNET ? 'Not trading yet' : 'Test trading only'}</Stat>
          <Stat label="Network">{IS_MAINNET ? 'Mainnet' : 'Devnet'}</Stat>
          <Stat label="Supply">{mint ? count(Number(mint.supply) / 10 ** mint.decimals) : '–'}</Stat>
          <Stat label="Holders">{holderCount === null ? '–' : count(holderCount)}</Stat>
        </dl>
      </div>
      {trading && <TokenMarket token={market} />}
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_22rem]">
        <section className="panel">
          <h2 className="heading">Largest holders</h2>
          {!holders || !mint ? (
            <p className="muted mt-3">{holdersError || mintError ? 'Holder data is unavailable right now.' : 'Loading holders…'}</p>
          ) : (
            <table className="mt-2 w-full text-right tabular-nums">
              <thead>
                <tr className="muted text-sm">
                  <th className="py-2 text-left font-normal">Wallet</th>
                  <th className="font-normal">Amount</th>
                  <th className="font-normal">Share</th>
                </tr>
              </thead>
              <tbody>
                {holders.slice(0, 10).map((h) => {
                  const share = shareOf(h.amount, mint.supply)
                  return (
                    <tr key={h.owner} className="border-t border-(--line)">
                      <td className="py-3 text-left">
                        <a className="underline" href={explorerUrl('address', h.owner)} target="_blank" rel="noreferrer">{shorten(h.owner)}</a>
                      </td>
                      <td>{formatAmount(h.amount, mint.decimals)}</td>
                      <td>{share < 0.01 ? '<0.01%' : share < 100 && share > 99.99 ? '>99.99%' : `${share.toFixed(2)}%`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </section>
        <TokenSafety mint={mint} mintError={mintError} holders={holders} holdersError={holdersError} />
      </div>
    </>
  )
}
