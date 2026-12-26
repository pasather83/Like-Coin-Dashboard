import { useEffect, useRef, useState } from 'react'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { useWalletModal } from '@solana/wallet-adapter-react-ui'
import { toast } from 'react-toastify'
import { explorerUrl } from '../config'
import { SocialWalletAdapter } from '../services/SocialWalletAdapter'
import { buildTransfer, parseRecipient } from '../services/token'
import { formatAmount, parseAmount } from '../utils/amount'
import { readTipLink } from '../utils/tipLink'

const TxLink = ({ signature, children }) => (
  <a href={explorerUrl('tx', signature)} target="_blank" rel="noreferrer">{children}</a>
)

export const SendTip = ({ balance, decimals, onSent }) => {
  const { connection } = useConnection()
  const { publicKey, sendTransaction, wallet } = useWallet()
  const { setVisible } = useWalletModal()
  const [link] = useState(() => readTipLink(window.location.search))
  const [to, setTo] = useState(link.to)
  const [amount, setAmount] = useState(link.amount)
  const [sending, setSending] = useState(false)
  const form = useRef(null)
  // Someone arriving from a tip link came to send, so take them straight there.
  useEffect(() => {
    if (link.to || link.invalid) form.current?.scrollIntoView()
  }, [link])
  const ready = balance !== null && decimals !== undefined

  const submit = async (event) => {
    event.preventDefault()
    if (!publicKey) return setVisible(true)
    let signature
    setSending(true)
    try {
      const recipient = parseRecipient(to, publicKey)
      const raw = parseAmount(amount, decimals)
      if (raw > balance) throw new Error('You do not have that much GLADTIP.')

      const latest = await connection.getLatestBlockhash()
      const tx = buildTransfer(publicKey, recipient, raw, decimals)
      tx.feePayer = publicKey
      tx.recentBlockhash = latest.blockhash
      signature = await sendTransaction(tx, connection)
      const result = await connection.confirmTransaction({ signature, ...latest }, 'confirmed')
      if (result.value.err) throw new Error('Solana rejected the transfer.')

      toast.success(<TxLink signature={signature}>Tip sent. View the transfer</TxLink>)
      setTo('')
      setAmount('')
      onSent()
    } catch (err) {
      console.error('Send failed:', err)
      // Once submitted, a timeout does not prove failure, so avoid prompting a double send.
      toast.error(
        signature
          ? <TxLink signature={signature}>Not confirmed. Check this transfer before trying again</TxLink>
          : err.message || 'The transfer was not sent.',
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <form ref={form} onSubmit={submit} className="panel grid content-start gap-4" id="send">
      <h2 className="heading">Send a tip</h2>
      {link.invalid && <p role="alert" className="font-medium">This tip link has an invalid wallet address. Ask the person for a new one.</p>}
      {link.to && link.to === to && (
        <p className="rounded-2xl bg-(--yellow) p-4 font-medium text-[#0b0d12]">
          A tip link filled this in. Check this address belongs to the person you mean to tip:
          <span className="mt-1 block break-all font-bold">{link.to}</span>
        </p>
      )}
      <label className="grid gap-2 font-medium">
        Their wallet address
        <input className="field" value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" spellCheck="false" required />
      </label>
      <label className="grid gap-2 font-medium">
        <span className="flex justify-between gap-4">
          Amount of GLADTIP
          {publicKey && ready && <span className="muted">You have {formatAmount(balance, decimals)}</span>}
        </span>
        <input className="field" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoComplete="off" required />
      </label>
      <button className="button button-main" formNoValidate={!publicKey} disabled={sending || (publicKey && (!ready || balance === 0n))}>
        {!publicKey ? 'Connect a wallet to send' : sending ? 'Waiting for confirmation…' : balance === 0n ? 'You have no GLADTIP yet' : 'Send tip'}
      </button>
      {publicKey && balance === 0n && wallet?.adapter instanceof SocialWalletAdapter && (
        <p className="font-medium">Expected a balance? Google and Facebook open two separate wallets, so try the other one.</p>
      )}
      <p className="muted text-sm">You approve every tip in your own wallet. Solana charges a small fee in SOL.</p>
    </form>
  )
}
