import { useState } from 'react'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { toast } from 'react-toastify'
import { explorerUrl } from '../config'
import { buildTransfer, parseRecipient } from '../services/likeToken'
import { parseAmount } from '../utils/amount'

export const SendLike = ({ balance, decimals, onSent }) => {
  const { connection } = useConnection()
  const { publicKey, sendTransaction } = useWallet()
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [sending, setSending] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    let signature
    setSending(true)
    try {
      const recipient = parseRecipient(to, publicKey)
      const raw = parseAmount(amount, decimals)
      if (raw > balance) throw new Error('You do not have that much LIKE.')

      const latest = await connection.getLatestBlockhash()
      const tx = buildTransfer(publicKey, recipient, raw, decimals)
      tx.feePayer = publicKey
      tx.recentBlockhash = latest.blockhash
      signature = await sendTransaction(tx, connection)
      const result = await connection.confirmTransaction({ signature, ...latest }, 'confirmed')
      if (result.value.err) throw new Error('Solana rejected the transfer.')

      toast.success(<a href={explorerUrl('tx', signature)} target="_blank" rel="noreferrer">LIKE sent. View the transfer</a>)
      setTo('')
      setAmount('')
      onSent()
    } catch (err) {
      console.error('Send failed:', err)
      // Once submitted, a timeout does not prove failure, so avoid prompting a double send.
      toast.error(
        signature
          ? <a href={explorerUrl('tx', signature)} target="_blank" rel="noreferrer">Not confirmed. Check this transfer before trying again</a>
          : err.message || 'The transfer was not sent.',
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-3">
      <h3 className="font-bold">Send a tip</h3>
      <label className="grid gap-1">
        Wallet address
        <input className="field" value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" spellCheck="false" required />
      </label>
      <label className="grid gap-1">
        Amount of LIKE
        <input className="field" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoComplete="off" required />
      </label>
      <button className="primary" disabled={sending || !balance || decimals === undefined}>
        {sending ? 'Waiting for confirmation…' : 'Send LIKE'}
      </button>
      <p className="text-sm opacity-70">You approve every transfer in your own wallet and pay the network fee in SOL.</p>
    </form>
  )
}
