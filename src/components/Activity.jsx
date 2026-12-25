import { explorerUrl } from '../config'
import { formatAmount } from '../utils/amount'

export const Activity = ({ wallet, mint }) => {
  const { balance, transfers, balanceError, transfersError, refresh } = wallet

  return (
    <section className="panel md:col-span-2">
      <h2 className="title">Your LIKE</h2>
      <p className="mt-3 font-display text-5xl font-extrabold break-all" aria-live="polite">
        {balanceError ? 'Unavailable' : balance === null || !mint ? 'Loading…' : formatAmount(balance, mint.decimals)}
      </p>
      {(balanceError || transfersError) && (
        <button className="mt-3 cursor-pointer underline" onClick={refresh}>Could not load everything. Try again</button>
      )}
      {mint && transfers.length > 0 && (
        <ul className="mt-5 divide-y divide-(--line)">
          {transfers.map((t) => (
            <li key={t.signature}>
              <a className="flex justify-between gap-4 py-3 hover:underline" href={explorerUrl('tx', t.signature)} target="_blank" rel="noreferrer">
                <span className="font-medium">{t.change > 0n ? 'Received' : 'Sent'} {formatAmount(t.change > 0n ? t.change : -t.change, mint.decimals)}</span>
                <span className="muted">{t.blockTime ? new Date(t.blockTime * 1000).toLocaleDateString() : ''}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
