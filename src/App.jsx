import { useWallet } from '@solana/wallet-adapter-react'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import { IS_MAINNET } from './config'
import { useTheme } from './contexts/ThemeContext'
import { useLikeWallet } from './hooks/useLikeWallet'
import { useMint } from './hooks/useMint'
import { Activity } from './components/Activity'
import ErrorBoundary from './components/ErrorBoundary'
import { SendLike } from './components/SendLike'
import { ThemeToggle } from './components/ThemeToggle'
import { Thumb } from './components/Thumb'
import { TipLink } from './components/TipLink'
import { TokenFacts } from './components/TokenFacts'
import { WalletButton } from './components/WalletButton'

function App() {
  const { theme } = useTheme()
  const { publicKey } = useWallet()
  const { mint, error } = useMint()
  const wallet = useLikeWallet()

  return (
    <div className="mx-auto max-w-[90rem] px-3 pb-10 sm:px-5">
      <ToastContainer theme={theme} position="bottom-right" />
      <header className="flex items-center justify-between gap-2 py-3">
        <span className="font-display text-xl font-extrabold tracking-tight sm:text-2xl">Like Coin</span>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <WalletButton />
        </div>
      </header>
      <main className="grid gap-3 sm:gap-5">
        <section className="hero grid md:grid-cols-[1.45fr_1fr]">
          <div className="flex flex-col justify-between gap-10 p-6 sm:p-10 lg:p-14">
            <h1 className="hero-title">Send a like that counts.</h1>
            <div className="grid gap-6">
              <p className="max-w-lg text-lg font-medium sm:text-xl">
                LIKE is a token on Solana for tipping people whose posts, work and ideas you enjoy.
              </p>
              {!IS_MAINNET && <p className="max-w-lg font-medium">This is a test version on Solana Devnet. These tokens have no value.</p>}
              <a href="#send" className="button w-fit bg-[#12151c] text-white">Send a tip</a>
            </div>
          </div>
          <Thumb />
        </section>
        <ErrorBoundary>
          <div className="grid gap-3 sm:gap-5 md:grid-cols-2">
            {publicKey && <Activity wallet={wallet} mint={mint} />}
            <SendLike balance={wallet.balance} decimals={mint?.decimals} onSent={wallet.refresh} />
            <TipLink />
            <TokenFacts mint={mint} error={error} />
          </div>
        </ErrorBoundary>
      </main>
      <footer className="muted px-2 pt-8 text-sm">LIKE is not an investment product and nothing here is financial advice.</footer>
    </div>
  )
}

export default App
