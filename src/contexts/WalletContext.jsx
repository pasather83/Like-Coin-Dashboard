import { useEffect, useMemo } from 'react'
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react'
import { WalletModalProvider, useWalletModal } from '@solana/wallet-adapter-react-ui'
import { WalletNotReadyError, WalletSignTransactionError, WalletWindowClosedError } from '@solana/wallet-adapter-base'
import { CoinbaseWalletAdapter } from '@solana/wallet-adapter-coinbase'
import { LedgerWalletAdapter } from '@solana/wallet-adapter-ledger'
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom'
import { SolflareWalletAdapter } from '@solana/wallet-adapter-solflare'
import { TrustWalletAdapter } from '@solana/wallet-adapter-trust'
import { toast } from 'react-toastify'
import '@solana/wallet-adapter-react-ui/styles.css'
import { NETWORK, RPC_URL, SOCIAL_LOGIN_ID } from '../config'
import { SocialWalletAdapter, loadSocialLogin } from '../services/SocialWalletAdapter'

const onError = (error, adapter) => {
  console.error('Wallet error:', error)
  // A Ledger has no window of its own to explain why connecting failed.
  if (adapter?.name === 'Ledger' && !adapter.connected && !(error instanceof WalletNotReadyError)) {
    toast.error('Ledger did not connect. Plug it in, unlock it, open its Solana app and try again.')
  }
  if (adapter instanceof SocialWalletAdapter && !(error instanceof WalletWindowClosedError || error instanceof WalletSignTransactionError)) {
    toast.error('Sign-in did not work. Allow pop-ups for this site and try again.')
  }
}

// Browsers block a sign-in window that opens late, so get ready while the wallet list is on screen.
const SocialLoginLoader = () => {
  const { visible } = useWalletModal()
  useEffect(() => {
    if (visible) loadSocialLogin().catch((error) => console.error('Sign-in did not load:', error))
  }, [visible])
  return null
}

export const WalletContextProvider = ({ children }) => {
  // Always listed. Other installed wallets that follow the Wallet Standard are found automatically.
  const wallets = useMemo(() => [
    ...(SOCIAL_LOGIN_ID ? [
      new SocialWalletAdapter({ provider: 'google', name: 'Continue with Google', icon: '/google.svg' }),
      new SocialWalletAdapter({ provider: 'facebook', name: 'Continue with Facebook', icon: '/facebook.svg' }),
    ] : []),
    new PhantomWalletAdapter(),
    new SolflareWalletAdapter({ network: NETWORK }),
    new LedgerWalletAdapter(),
    new CoinbaseWalletAdapter(),
    new TrustWalletAdapter(),
  ], [])

  return (
    <ConnectionProvider endpoint={RPC_URL}>
      <WalletProvider wallets={wallets} onError={onError} autoConnect>
        <WalletModalProvider>
          {SOCIAL_LOGIN_ID && <SocialLoginLoader />}
          {children}
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  )
}
