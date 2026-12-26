import { explorerUrl } from '../config'
import { formatAmount } from '../utils/amount'

export const Activity = ({ wallet, mint }) => {
  const { balance, transfers, balanceError, transfersError, refresh } = wallet

  return (
    <section className="panel">
      <h2 className="heading">Your GLADTIP</h2>
      <p className="mt-3 font-display text-3xl font-bold tabular-nums break-all" aria-live="polite">
        {balanceError ? 'Unavailable' : balance === null || !mint ? 'Loading…' : formatAmount(balance, mint.decimals)}
      </p>
      {(balanceError || transfersError) && (
        <button className="mt-3 cursor-pointer underline" onClick={refresh}>Could not load everything. Try again</button>
      )}
      {mint && transfers.length > 0 && (
        <ul className="mt-5 divide-y divide-(--line)">
          {transfers.map((t) => (
            <li key={t.signature} className="py-3">
              <a className="flex justify-between gap-4 hover:underline" href={explorerUrl('tx', t.signature)} target="_blank" rel="noreferrer">
                <span className="font-medium">{t.change > 0n ? 'Received' : 'Sent'} {formatAmount(t.change > 0n ? t.change : -t.change, mint.decimals)}</span>
                <span className="muted">{t.blockTime ? new Date(t.blockTime * 1000).toLocaleDateString() : ''}</span>
              </a>
              {t.note && <p className="note">{t.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
