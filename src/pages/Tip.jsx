import { useWallet } from '@solana/wallet-adapter-react'
import { Activity } from '../components/Activity'
import { Change } from '../components/Change'
import { SendTip } from '../components/SendTip'
import { Thumb } from '../components/Thumb'
import { TipLink } from '../components/TipLink'
import { price } from '../utils/number'

export const Tip = ({ wallet, mint, market }) => {
  const { publicKey } = useWallet()

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="mx-auto grid w-full max-w-xl gap-4">
        <h1 className="page-title text-center">Make someone’s day.</h1>
        <SendTip balance={wallet.balance} decimals={mint?.decimals} onSent={wallet.refresh} />
        {market.data && (
          <div className="grid grid-cols-2 gap-4">
            {market.data.slice(0, 2).map((t) => (
              <a key={t.id} href="#/markets" className="panel flex items-center gap-3 !p-3 hover:bg-(--raised)">
                <img src={t.icon} alt="" className="h-8 w-8 rounded-full" />
                <span className="font-semibold">{t.symbol}</span>
                <span className="ml-auto grid text-right text-sm tabular-nums"><span>{price(t.usdPrice)}</span><Change value={t.stats24h?.priceChange} /></span>
              </a>
            ))}
          </div>
        )}
        {publicKey && <Activity wallet={wallet} mint={mint} />}
      </div>
      <div className="mx-auto grid w-full max-w-xl gap-4">
        <TipLink />
        <Thumb />
      </div>
    </div>
  )
}
