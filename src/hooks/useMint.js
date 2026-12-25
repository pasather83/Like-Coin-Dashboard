import { useEffect, useState } from 'react'
import { useConnection } from '@solana/wallet-adapter-react'
import { getMint } from '@solana/spl-token'
import { TOKEN_MINT } from '../config'

export const useMint = () => {
  const { connection } = useConnection()
  const [state, setState] = useState({ mint: null, error: false })

  useEffect(() => {
    let active = true
    getMint(connection, TOKEN_MINT)
      .then((mint) => active && setState({ mint, error: false }))
      .catch((err) => {
        console.error('Could not load the token:', err)
        if (active) setState({ mint: null, error: true })
      })
    return () => { active = false }
  }, [connection])

  return state
}
