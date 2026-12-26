import { PoolCard } from '../components/PoolCard'
import { SwapCard } from '../components/SwapCard'
import { IS_MAINNET, TRADING_OPEN } from '../config'

export const Buy = ({ onSwapped }) => {
  if (!TRADING_OPEN) {
    return (
      <section className="panel mx-auto max-w-xl text-center">
        <h1 className="page-title">Buying is not open yet</h1>
        <p className="muted mt-2">GLADTIP is not for sale anywhere. Anyone offering it to you now is not Gladtip.</p>
      </section>
    )
  }
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="mx-auto grid w-full max-w-xl gap-4">
        <h1 className="page-title text-center">Swap into GLADTIP and back.</h1>
        <SwapCard onSwapped={onSwapped} />
      </div>
      <div className="mx-auto grid w-full max-w-xl gap-4">
        {!IS_MAINNET && (
          <section className="panel">
            <h2 className="heading">Practise with free test coins</h2>
            <p className="muted mt-2">Set your wallet to Devnet, then get free coins from the <a className="underline" href="https://faucet.solana.com" target="_blank" rel="noreferrer">SOL faucet</a> or <a className="underline" href="https://faucet.circle.com" target="_blank" rel="noreferrer">USDC faucet</a>. Test prices mean nothing.</p>
          </section>
        )}
        <PoolCard />
        <section className="panel">
          <h2 className="heading">Before you buy</h2>
          <ul className="muted mt-2 grid list-disc gap-1.5 pl-5">
            <li>GLADTIP is for tipping. It is not an investment.</li>
            <li>The price can fall to zero, and you may not be able to sell.</li>
            <li>A finished swap cannot be undone.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
