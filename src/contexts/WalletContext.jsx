import { useMemo } from 'react'
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react'
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui'
import { WalletNotReadyError } from '@solana/wallet-adapter-base'
import { CoinbaseWalletAdapter } from '@solana/wallet-adapter-coinbase'
import { LedgerWalletAdapter } from '@solana/wallet-adapter-ledger'
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom'
import { SolflareWalletAdapter } from '@solana/wallet-adapter-solflare'
import { TrustWalletAdapter } from '@solana/wallet-adapter-trust'
import { toast } from 'react-toastify'
import '@solana/wallet-adapter-react-ui/styles.css'
import { NETWORK, RPC_URL } from '../config'

const onError = (error, adapter) => {
  console.error('Wallet error:', error)
  // A Ledger has no window of its own to explain why connecting failed.
  if (adapter?.name === 'Ledger' && !adapter.connected && !(error instanceof WalletNotReadyError)) {
    toast.error('Ledger did not connect. Plug it in, unlock it, open its Solana app and try again.')
  }
}

export const WalletContextProvider = ({ children }) => {
  // Always listed. Other installed wallets that follow the Wallet Standard are found automatically.
  const wallets = useMemo(() => [
    new PhantomWalletAdapter(),
    new SolflareWalletAdapter({ network: NETWORK }),
    new LedgerWalletAdapter(),
    new CoinbaseWalletAdapter(),
    new TrustWalletAdapter(),
  ], [])

  return (
    <ConnectionProvider endpoint={RPC_URL}>
      <WalletProvider wallets={wallets} onError={onError} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  )
}
