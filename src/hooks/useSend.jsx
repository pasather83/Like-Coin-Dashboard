import { useState } from 'react'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { toast } from 'react-toastify'
import { TxLink } from '../components/TxLink'

// Builds a transaction, asks the visitor's wallet to approve it and waits for Solana. Returns true once confirmed.
export const useSend = () => {
  const { connection } = useConnection()
  const { sendTransaction } = useWallet()
  const [sending, setSending] = useState(false)

  const send = async (build, done, notSent) => {
    let signature
    setSending(true)
    try {
      const latest = await connection.getLatestBlockhash()
      const tx = await build(latest.blockhash)
      signature = await sendTransaction(tx, connection)
      const result = await connection.confirmTransaction({ signature, ...latest }, 'confirmed')
      if (result.value.err) throw new Error('Solana rejected the transaction.')
      toast.success(<TxLink signature={signature}>{done}. View it on Solana</TxLink>)
      return true
    } catch (err) {
      console.error('Send failed:', err)
      // Once submitted, a timeout does not prove failure, so avoid prompting a double send.
      toast.error(
        signature
          ? <TxLink signature={signature}>Not confirmed. Check this transaction before trying again</TxLink>
          : err.message || notSent,
      )
      return false
    } finally {
      setSending(false)
    }
  }

  return { send, sending }
}
