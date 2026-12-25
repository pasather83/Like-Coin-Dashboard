import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import { IS_MAINNET } from './config'
import { useTheme } from './contexts/ThemeContext'
import { useMint } from './hooks/useMint'
import ErrorBoundary from './components/ErrorBoundary'
import { ThemeToggle } from './components/ThemeToggle'
import { TokenFacts } from './components/TokenFacts'
import { WalletButton } from './components/WalletButton'
import { WalletPanel } from './components/WalletPanel'

function App() {
  const { theme } = useTheme()
  const { mint, error } = useMint()

  return (
    <>
      <ToastContainer theme={theme} position="bottom-right" />
      {!IS_MAINNET && (
        <p className="bg-gold px-4 py-2 text-center font-medium text-ink">
          Test version on Solana Devnet. These tokens have no value.
        </p>
      )}
      <div className="mx-auto max-w-5xl px-4 pb-16">
        <header className="flex flex-wrap items-center justify-between gap-3 py-4">
          <span className="flex items-center gap-3 font-bold">
            <img src="/Logo.jpg" alt="" className="h-12 w-12 rounded-lg" />
            Like Coin
          </span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <WalletButton />
          </div>
        </header>
        <main>
          <div className="py-12 sm:py-16">
            <h1 className="max-w-2xl text-4xl font-bold sm:text-6xl">Send a like that counts.</h1>
            <p className="mt-4 max-w-xl text-lg opacity-80">
              LIKE is a token on Solana for tipping people whose posts, work and ideas you enjoy.
            </p>
          </div>
          <ErrorBoundary>
            <div className="grid items-start gap-6 md:grid-cols-2">
              <WalletPanel mint={mint} />
              <TokenFacts mint={mint} error={error} />
            </div>
          </ErrorBoundary>
        </main>
        <footer className="mt-12 text-sm opacity-70">
          LIKE is not an investment product and nothing here is financial advice.
        </footer>
      </div>
    </>
  )
}

export default App
