import { LIKE_MINT, explorerUrl } from '../config'
import { formatAmount } from '../utils/amount'

const Fact = ({ label, children }) => (
  <div className="py-3 sm:flex sm:justify-between sm:gap-6">
    <dt className="opacity-70">{label}</dt>
    <dd className="font-medium break-all sm:text-right">{children}</dd>
  </div>
)

export const TokenFacts = ({ mint, error }) => {
  const show = (value) => (mint ? value(mint) : error ? 'Unavailable' : 'Loading…')

  return (
    <section className="card">
      <h2 className="text-xl font-bold">Check the token yourself</h2>
      <p className="mt-1 opacity-70">Read live from Solana, not typed in by us.</p>
      <dl className="mt-3 divide-y divide-black/10 dark:divide-white/10">
        <Fact label="Token address">
          <a className="underline" href={explorerUrl('address', LIKE_MINT.toBase58())} target="_blank" rel="noreferrer">
            {LIKE_MINT.toBase58()}
          </a>
        </Fact>
        <Fact label="Current supply">{show((m) => `${formatAmount(m.supply, m.decimals)} LIKE`)}</Fact>
        <Fact label="Can more be created?">
          {show((m) => (m.mintAuthority ? 'Yes, minting is still open' : 'No, supply is fixed'))}
        </Fact>
        <Fact label="Can balances be frozen?">{show((m) => (m.freezeAuthority ? 'Yes' : 'No'))}</Fact>
      </dl>
    </section>
  )
}
