import { LIKE_MINT, explorerUrl } from '../config'
import { formatAmount } from '../utils/amount'

const Fact = ({ label, children }) => (
  <div className="grid content-start gap-1">
    <dt className="muted">{label}</dt>
    <dd className="font-display text-2xl font-bold break-words">{children}</dd>
  </div>
)

export const TokenFacts = ({ mint, error }) => {
  const show = (value) => (mint ? value(mint) : error ? 'Unavailable' : 'Loading…')

  return (
    <section className="panel md:col-span-2">
      <h2 className="title">Don’t take our word for it</h2>
      <p className="muted mt-2 max-w-xl">These facts are read live from Solana each time you open the page.</p>
      <dl className="mt-7 grid gap-7 sm:grid-cols-3">
        <Fact label="Coins in existence">{show((m) => formatAmount(m.supply, m.decimals))}</Fact>
        <Fact label="Can more be created?">{show((m) => (m.mintAuthority ? 'Yes, minting is open' : 'No, supply is fixed'))}</Fact>
        <Fact label="Can your balance be frozen?">{show((m) => (m.freezeAuthority ? 'Yes' : 'No'))}</Fact>
      </dl>
      <p className="mt-7 break-all">
        <span className="muted">Token address </span>
        <a className="underline" href={explorerUrl('address', LIKE_MINT.toBase58())} target="_blank" rel="noreferrer">{LIKE_MINT.toBase58()}</a>
      </p>
    </section>
  )
}
