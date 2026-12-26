import { useCallback, useState } from 'react'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { useWalletModal } from '@solana/wallet-adapter-react-ui'
import { IS_MAINNET } from '../config'
import { useLoad } from '../hooks/useLoad'
import { useSend } from '../hooks/useSend'
import { GLADTIP, MAX_FEE, OTHERS, SOL, buildSwap, fetchCoinBalance, fetchQuote } from '../services/swap'
import { formatAmount, parseAmount } from '../utils/amount'
import { coins, shorten } from '../utils/number'
import { Icon } from './Icon'

const SLIPPAGE = [50, 100, 300]
const KEEP_FOR_FEES = 10_000_000n // 0.01 SOL
const toNumber = (raw, coin) => Number(raw) / 10 ** coin.decimals
const symbolOf = (mint) => [GLADTIP, ...OTHERS].find((c) => c.mint.toBase58() === mint)?.symbol ?? shorten(mint)
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const Coin = ({ coin, onChange, label }) => (
  <span className="coin">
    <img src={coin.icon} alt="" className="h-6 w-6 rounded-full" />
    {onChange && OTHERS.length > 1 ? (
      <select aria-label={label} value={coin.symbol} onChange={(e) => onChange(OTHERS.find((o) => o.symbol === e.target.value))}>
        {OTHERS.map((o) => <option key={o.symbol}>{o.symbol}</option>)}
      </select>
    ) : coin.symbol}
  </span>
)

const Row = ({ label, children, className = '' }) => (
  <div className="flex justify-between gap-4"><dt className="muted">{label}</dt><dd className={`text-right tabular-nums ${className}`}>{children}</dd></div>
)

export const SwapCard = ({ onSwapped }) => {
  const { connection } = useConnection()
  const { publicKey, wallet } = useWallet()
  const { setVisible } = useWalletModal()
  const { send, sending } = useSend()
  const [other, setOther] = useState(SOL)
  const [buying, setBuying] = useState(true)
  const [text, setText] = useState('')
  const [slippageBps, setSlippage] = useState(100)
  const [accepted, setAccepted] = useState(null)
  const from = buying ? other : GLADTIP
  const to = buying ? GLADTIP : other

  let amount = null
  let amountError = ''
  if (text.trim()) {
    try { amount = parseAmount(text, from.decimals) } catch (err) { amountError = err.message }
  }

  const loadBalances = useCallback(async () => {
    if (!publicKey) return null
    const [spend, sol] = await Promise.all([fetchCoinBalance(connection, publicKey, from), fetchCoinBalance(connection, publicKey, SOL)])
    return { spend, sol }
  }, [connection, publicKey, from])
  const { data: balances, error: balanceError, retry: reloadBalances } = useLoad(loadBalances)

  const loadQuote = useCallback(async (signal) => {
    if (amount === null) return null
    await pause(350) // wait for the visitor to stop typing
    if (signal.aborted) return null
    // An amount the pool cannot price is an answer, not a loading failure.
    return fetchQuote({ from, to, amount, slippageBps }, signal).catch((err) => {
      if (signal.aborted) throw err
      return { problem: err instanceof TypeError ? 'Prices are unavailable right now. Trying again shortly.' : err.message }
    })
  }, [from, to, amount, slippageBps])
  const { data: answer, retry: reloadQuote } = useLoad(loadQuote, 15_000)
  const quote = answer?.output ? answer : null
  const problem = amountError || answer?.problem

  const impact = quote?.impact ?? 0
  const severe = impact >= 15
  // Agreeing covers this swap only, not a different amount or coin typed later.
  const swapId = `${from.symbol}:${amount}`
  const tooMuch = balances && amount !== null && amount > balances.spend
  const noFee = balances && !tooMuch && balances.sol - (from === SOL && amount ? amount : 0n) < MAX_FEE
  const spendable = balances && (from === SOL ? (balances.spend > KEEP_FOR_FEES ? balances.spend - KEEP_FOR_FEES : 0n) : balances.spend)

  const fill = (part) => setText(formatAmount((spendable * part) / 100n, from.decimals).replaceAll(',', ''))
  const flip = () => {
    // Carry the quoted amount over, so selling back starts from what buying gives.
    setText(quote ? formatAmount(quote.output, to.decimals).replaceAll(',', '') : '')
    setBuying(!buying)
  }
  const submit = async (event) => {
    event.preventDefault()
    if (!publicKey) return setVisible(true)
    if (!quote) return
    const versions = wallet?.adapter.supportedTransactionVersions
    const ok = await send((blockhash) => buildSwap(connection, publicKey, quote, blockhash, versions), 'Swap done', 'The swap was not sent.')
    if (ok) { setText(''); onSwapped() } else reloadQuote()
    reloadBalances()
  }

  const blocked = tooMuch ? `Not enough ${from.symbol}`
    : noFee ? 'You need a little SOL for the network fee'
    : !quote ? (amount === null ? 'Enter an amount' : problem ? 'Try another amount' : 'Getting a price…')
    : !balances ? (balanceError ? 'Balance unavailable' : 'Loading your balance…')
    : severe && accepted !== swapId ? 'Tick the box to continue' : null

  return (
    <form onSubmit={submit} className="panel grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 className="heading">{buying ? 'Buy GLADTIP' : 'Sell GLADTIP'}</h2>
        <div className="flex items-center gap-1 text-sm" role="group" aria-label="Most the price may move against you">
          <span className="muted mr-1">Allowed price slip</span>
          {SLIPPAGE.map((bps) => (
            <button key={bps} type="button" className="chip" aria-pressed={bps === slippageBps} onClick={() => setSlippage(bps)}>{bps / 100}%</button>
          ))}
        </div>
      </div>

      <div className="swap-box">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="pay" className="muted">You pay</label>
          {spendable !== null && spendable !== undefined && spendable > 0n && (
            <span className="flex gap-1">
              <button type="button" className="mini" onClick={() => fill(50n)}>Half</button>
              <button type="button" className="mini" onClick={() => fill(100n)}>Max</button>
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <input id="pay" className="swap-amount" value={text} onChange={(e) => setText(e.target.value)} placeholder="0" inputMode="decimal" autoComplete="off" />
          <Coin coin={from} onChange={buying ? setOther : null} label="Pay with" />
        </div>
        {balances && <p className="muted text-sm tabular-nums">You have {coins(toNumber(balances.spend, from))} {from.symbol}</p>}
      </div>

      <button type="button" className="flip" onClick={flip} aria-label={buying ? 'Switch to selling' : 'Switch to buying'}><Icon name="buy" /></button>

      <div className="swap-box">
        <span className="muted">You get about</span>
        <div className="flex items-center gap-3">
          <output className={`swap-amount ${quote ? '' : 'muted'}`} aria-live="polite">{quote ? coins(toNumber(quote.output, to)) : '0'}</output>
          <Coin coin={to} onChange={buying ? null : setOther} label="Receive" />
        </div>
      </div>

      {problem && <p role="alert" className="font-medium text-(--down)">{problem}</p>}
      {quote && (
        <dl className="grid gap-1.5 px-1 text-sm">
          <Row label="Rate">1 {from.symbol} = {coins(toNumber(quote.output, to) / toNumber(amount, from))} {to.symbol}</Row>
          <Row label="You get at least">{coins(toNumber(quote.minimum, to))} {to.symbol}</Row>
          <Row label="Worse than listed price by" className={severe ? 'font-semibold text-(--down)' : impact >= 5 ? 'font-semibold text-(--warn)' : ''}>{impact < 0.01 ? '<0.01' : impact.toLocaleString('en-US', { maximumFractionDigits: 2 })}%</Row>
          <Row label="Pool fees">{quote.feePercent.toFixed(2)}%</Row>
          {quote.route.length > 1 && <Row label="Route">{[from.symbol, ...quote.route.map(symbolOf)].join(' → ')}</Row>}
        </dl>
      )}
      {severe && (
        <label className="flex cursor-pointer gap-3 rounded-xl bg-(--warn-soft) p-3 font-medium text-(--warn)">
          <input type="checkbox" className="h-5 w-5 shrink-0" checked={accepted === swapId} onChange={(e) => setAccepted(e.target.checked ? swapId : null)} />
          The pool is small, so I would get about {Math.round(impact)}% less than the listed price. I want it anyway.
        </label>
      )}

      <button className="button button-main" disabled={sending || (publicKey && Boolean(blocked))}>
        {!publicKey ? 'Connect a wallet' : sending ? 'Waiting for your wallet and Solana…' : blocked || (buying ? 'Buy GLADTIP' : 'Sell GLADTIP')}
      </button>
      <p className="muted text-sm">You approve every swap in your own wallet. Raydium provides the price and prepares the swap. Gladtip adds no fee. The GLADTIP pool charges 0.25%, and {IS_MAINNET ? 'most' : 'after launch most'} of that goes to the Gladtip treasury.</p>
    </form>
  )
}
