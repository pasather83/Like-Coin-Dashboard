import { shareOf } from '../services/holders'

const Check = ({ label, state, children }) => (
  <div className="flex items-center justify-between gap-4 py-3">
    <dt className="muted">{label}</dt>
    <dd className={`rounded-lg px-2.5 py-1 text-sm font-semibold ${state === 'good' ? 'bg-(--up-soft) text-(--up)' : state === 'warn' ? 'bg-(--warn-soft) text-(--warn)' : 'muted'}`}>
      {children}
    </dd>
  </div>
)

export const TokenSafety = ({ mint, mintError, holders, holdersError }) => {
  const wait = (failed) => (failed ? 'Unavailable' : 'Loading…')
  const topTen = mint && holders ? shareOf(holders.slice(0, 10).reduce((sum, h) => sum + h.amount, 0n), mint.supply) : null

  return (
    <section className="panel">
      <h2 className="heading">Token safety</h2>
      <dl className="mt-2 divide-y divide-(--line)">
        <Check label="New coins can be minted" state={mint && (mint.mintAuthority ? 'warn' : 'good')}>
          {mint ? (mint.mintAuthority ? 'Yes' : 'No') : wait(mintError)}
        </Check>
        <Check label="Balances can be frozen" state={mint && (mint.freezeAuthority ? 'warn' : 'good')}>
          {mint ? (mint.freezeAuthority ? 'Yes' : 'No') : wait(mintError)}
        </Check>
        <Check label="Held by top 10 wallets" state={topTen === null ? null : topTen > 50 ? 'warn' : 'good'}>
          {topTen === null ? wait(mintError || holdersError) : `${topTen.toFixed(1)}%`}
        </Check>
      </dl>
    </section>
  )
}
