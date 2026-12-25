import { count, price, usd } from '../utils/number'
import { Change } from './Change'

const TokenName = ({ token }) => (
  <span className="flex items-center gap-3">
    <img src={token.icon} alt="" className="h-8 w-8 rounded-full bg-(--line)" loading="lazy" />
    <span className="grid text-left leading-tight">
      <span className="font-semibold">{token.symbol}</span>
      <span className="muted max-w-32 truncate text-sm">{token.name}</span>
    </span>
  </span>
)

export const MarketTable = ({ tokens, selected, onSelect }) => (
  <table className="w-full text-right tabular-nums">
    <thead>
      <tr className="muted text-sm">
        <th className="py-2 text-left font-normal">Token</th>
        <th className="font-normal">Price</th>
        <th className="font-normal">24h</th>
        <th className="hidden font-normal sm:table-cell">Market cap</th>
        <th className="hidden font-normal lg:table-cell">24h volume</th>
        <th className="hidden font-normal lg:table-cell">Liquidity</th>
        <th className="hidden font-normal xl:table-cell">Holders</th>
      </tr>
    </thead>
    <tbody>
      {tokens.map((t) => (
        <tr key={t.id} onClick={() => onSelect(t.id)} className={`cursor-pointer border-t border-(--line) hover:bg-(--raised) ${selected === t.id ? 'bg-(--raised)' : ''}`}>
          <td className="py-2.5 pl-2 text-left">
            <button className="cursor-pointer" aria-pressed={selected === t.id}><TokenName token={t} /></button>
          </td>
          <td>{price(t.usdPrice)}</td>
          <td className="pr-2 sm:pr-0"><Change value={t.stats24h?.priceChange} /></td>
          <td className="hidden sm:table-cell">{usd(t.mcap)}</td>
          <td className="hidden lg:table-cell">{usd((t.stats24h?.buyVolume || 0) + (t.stats24h?.sellVolume || 0))}</td>
          <td className="hidden lg:table-cell">{usd(t.liquidity)}</td>
          <td className="hidden pr-2 xl:table-cell">{count(t.holderCount)}</td>
        </tr>
      ))}
    </tbody>
  </table>
)
