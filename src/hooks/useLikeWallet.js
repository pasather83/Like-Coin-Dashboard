import { useCallback, useEffect, useState } from 'react'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { fetchBalance, fetchTransfers } from '../services/likeToken'

const EMPTY = { balance: null, transfers: [], balanceError: false, transfersError: false }

export const useLikeWallet = () => {
  const { connection } = useConnection()
  const { publicKey } = useWallet()
  const [state, setState] = useState(EMPTY)
  const [version, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => setState(EMPTY), [publicKey])

  useEffect(() => {
    if (!publicKey) return
    let active = true
    const update = (patch) => active && setState((s) => ({ ...s, ...patch }))
    fetchBalance(connection, publicKey)
      .then((balance) => update({ balance, balanceError: false }))
      .catch((err) => { console.error('Balance failed:', err); update({ balanceError: true }) })
    fetchTransfers(connection, publicKey)
      .then((transfers) => update({ transfers, transfersError: false }))
      .catch((err) => { console.error('Transfers failed:', err); update({ transfersError: true }) })
    return () => { active = false }
  }, [connection, publicKey, version])

  return { ...state, refresh }
}
