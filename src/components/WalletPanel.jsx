import { useWallet } from '@solana/wallet-adapter-react'
import { explorerUrl } from '../config'
import { useLikeWallet } from '../hooks/useLikeWallet'
import { formatAmount } from '../utils/amount'
import { SendLike } from './SendLike'

export const WalletPanel = ({ mint }) => {
  const { publicKey } = useWallet()
  const { balance, transfers, balanceError, transfersError, refresh } = useLikeWallet()

  if (!publicKey) {
    return (
      <section className="card">
        <h2 className="text-xl font-bold">Your wallet</h2>
        <p className="mt-2 opacity-70">Connect a Solana wallet to see your LIKE and send tips.</p>
      </section>
    )
  }

  return (
    <section className="card">
      <h2 className="text-xl font-bold">Your LIKE</h2>
      <p className="mt-2 text-3xl font-bold break-all" aria-live="polite">
        {balanceError ? 'Unavailable' : balance === null || !mint ? 'Loading…' : formatAmount(balance, mint.decimals)}
      </p>
      {(balanceError || transfersError) && (
        <button className="mt-2 underline cursor-pointer" onClick={refresh}>Could not load everything. Try again</button>
      )}
      <SendLike balance={balance} decimals={mint?.decimals} onSent={refresh} />
      {mint && transfers.length > 0 && (
        <>
          <h3 className="mt-6 font-bold">Recent transfers</h3>
          <ul className="mt-2 divide-y divide-black/10 dark:divide-white/10">
            {transfers.map((t) => (
              <li key={t.signature}>
                <a className="flex justify-between gap-4 py-2 hover:underline" href={explorerUrl('tx', t.signature)} target="_blank" rel="noreferrer">
                  <span>{t.change > 0n ? '+' : ''}{formatAmount(t.change, mint.decimals)}</span>
                  <span className="opacity-70">{t.blockTime ? new Date(t.blockTime * 1000).toLocaleDateString() : ''}</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
