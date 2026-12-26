import { useState } from 'react'
import { useWallet } from '@solana/wallet-adapter-react'
import { useWalletModal } from '@solana/wallet-adapter-react-ui'
import { useSend } from '../hooks/useSend'
import { SocialWalletAdapter } from '../services/SocialWalletAdapter'
import { NOTE_LIMIT, buildTransfer, parseRecipient } from '../services/token'
import { formatAmount, parseAmount } from '../utils/amount'

const AMOUNTS = ['100', '500', '1000']

export const SendTip = ({ link, balance, decimals, onSent }) => {
  const { publicKey, wallet } = useWallet()
  const { setVisible } = useWalletModal()
  const { send, sending } = useSend()
  const [to, setTo] = useState(link.to)
  const [amount, setAmount] = useState(link.amount)
  const [note, setNote] = useState('')
  const ready = balance !== null && decimals !== undefined

  const submit = async (event) => {
    event.preventDefault()
    if (!publicKey) return setVisible(true)
    const sent = await send((blockhash) => {
      const recipient = parseRecipient(to, publicKey)
      const raw = parseAmount(amount, decimals)
      if (raw > balance) throw new Error('You do not have that much GLADTIP.')
      const tx = buildTransfer(publicKey, recipient, raw, decimals, note)
      tx.feePayer = publicKey
      tx.recentBlockhash = blockhash
      return tx
    }, 'Tip sent', 'The tip was not sent.')
    if (!sent) return
    if (!link.to) setTo('')
    setAmount('')
    setNote('')
    onSent()
  }

  return (
    <form onSubmit={submit} className="panel grid content-start gap-4" id="send">
      <h2 className="heading">Send a tip</h2>
      {link.invalid && <p role="alert" className="font-medium">This tip link has an invalid wallet address. Ask the person for a new one.</p>}
      {link.to && link.to === to && (
        <p className="rounded-2xl bg-(--yellow) p-4 font-medium text-[#0b0d12]">
          {link.name
            ? `A tip link filled this in and says it is for “${link.name}”. Gladtip cannot check that, so make sure you got the link from them. The wallet is:`
            : 'A tip link filled this in. Check this address belongs to the person you mean to tip:'}
          <span className="mt-1 block break-all font-bold">{link.to}</span>
        </p>
      )}
      <label className="grid gap-2 font-medium">
        Their wallet address
        <input className="field" value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" spellCheck="false" required />
      </label>
      <div className="grid gap-2">
        <label htmlFor="amount" className="flex justify-between gap-4 font-medium">
          Amount of GLADTIP
          {publicKey && ready && <span className="muted">You have {formatAmount(balance, decimals)}</span>}
        </label>
        <div className="flex flex-wrap gap-2">
          {AMOUNTS.map((a) => (
            <button key={a} type="button" className="amount" aria-pressed={amount === a} onClick={() => setAmount(a)}>{Number(a).toLocaleString('en-US')}</button>
          ))}
          <input id="amount" className="field min-w-32 flex-1 basis-32" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Other" inputMode="decimal" autoComplete="off" required />
        </div>
      </div>
      <label className="grid gap-2 font-medium">
        Add a note (optional)
        <textarea className="field min-h-20 resize-y py-3" value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_LIMIT} rows={2} placeholder="Your video made my morning!" />
        {note && <span className="muted text-sm font-normal">Anyone can read this on Solana, and it can never be deleted.</span>}
      </label>
      <button className="button button-main" formNoValidate={!publicKey} disabled={sending || (publicKey && (!ready || balance === 0n))}>
        {!publicKey ? 'Connect a wallet to send' : sending ? 'Waiting for confirmation…' : balance === 0n ? 'You have no GLADTIP yet' : 'Send tip'}
      </button>
      {publicKey && balance === 0n && <a className="button button-quiet" href="#/buy">Get some GLADTIP</a>}
      {publicKey && balance === 0n && wallet?.adapter instanceof SocialWalletAdapter && (
        <p className="font-medium">Expected a balance? Google and Facebook open two separate wallets, so try the other one.</p>
      )}
      <p className="muted text-sm">You approve every tip in your own wallet. Solana charges a small fee in SOL.</p>
    </form>
  )
}
