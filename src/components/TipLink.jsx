import { useState } from 'react'
import { useWallet } from '@solana/wallet-adapter-react'
import { toast } from 'react-toastify'
import { parseRecipient } from '../services/likeToken'
import { parseAmount } from '../utils/amount'
import { makeTipLink } from '../utils/tipLink'

export const TipLink = () => {
  const { publicKey } = useWallet()
  const [typed, setTyped] = useState(null)
  const [amount, setAmount] = useState('')
  const [link, setLink] = useState('')
  const address = typed ?? publicKey?.toBase58() ?? ''

  const create = async (event) => {
    event.preventDefault()
    let url
    try {
      const recipient = parseRecipient(address).toBase58()
      if (amount.trim()) parseAmount(amount, 9)
      url = makeTipLink(recipient, amount.trim())
    } catch (err) {
      toast.error(err.message)
      return
    }
    setLink(url)
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Tip link copied')
    } catch {
      toast.info('Your tip link is ready to copy')
    }
  }

  return (
    <form onSubmit={create} className="panel grid content-start gap-5">
      <h2 className="title">Get tipped</h2>
      <p className="muted">Make a link for your bio or posts. It opens this page with your address filled in.</p>
      <label className="grid gap-2 font-medium">
        Your wallet address
        <input className="field" value={address} onChange={(e) => { setTyped(e.target.value); setLink('') }} autoComplete="off" spellCheck="false" required />
      </label>
      <label className="grid gap-2 font-medium">
        Suggested amount (optional)
        <input className="field" value={amount} onChange={(e) => { setAmount(e.target.value); setLink('') }} inputMode="decimal" autoComplete="off" />
      </label>
      <button className="button button-quiet">Copy my tip link</button>
      {link && <a className="text-sm break-all underline" href={link}>{link}</a>}
    </form>
  )
}
