import { useCallback } from 'react'
import { PublicKey } from '@solana/web3.js'
import { useConnection } from '@solana/wallet-adapter-react'
import { explorerUrl } from '../config'
import { useLoad } from '../hooks/useLoad'
import { fetchTransfers } from '../services/token'
import { formatAmount } from '../utils/amount'
import { shorten } from '../utils/number'

export const Supporters = ({ address, decimals, version }) => {
  const { connection } = useConnection()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new version means a tip was just sent
  const load = useCallback(() => fetchTransfers(connection, new PublicKey(address)), [connection, address, version])
  const { data, error, retry } = useLoad(load)
  const tips = data?.filter((t) => t.from)

  return (
    <section className="panel">
      <h2 className="heading">Recent tips to this wallet</h2>
      {!tips || decimals === undefined ? (
        error ? <button className="mt-3 cursor-pointer underline" onClick={retry}>Could not load tips. Try again</button> : <p className="muted mt-2">Loading…</p>
      ) : tips.length === 0 ? <p className="muted mt-2">No recent tips. Yours could be the first.</p> : (
        <ul className="mt-2 divide-y divide-(--line)">
          {tips.map((t) => (
            <li key={t.signature} className="py-3">
              <a className="flex justify-between gap-4 hover:underline" href={explorerUrl('tx', t.signature)} target="_blank" rel="noreferrer">
                <span className="font-medium">{shorten(t.from)} tipped {formatAmount(t.change, decimals)}</span>
                <span className="muted shrink-0">{t.blockTime ? new Date(t.blockTime * 1000).toLocaleDateString() : ''}</span>
              </a>
              {t.note && <p className="note">{t.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
