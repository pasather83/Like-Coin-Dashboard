import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import { IS_MAINNET } from './config'
import { useTheme } from './contexts/ThemeContext'
import { useLoad } from './hooks/useLoad'
import { useMint } from './hooks/useMint'
import { useRoute } from './hooks/useRoute'
import { useTokenWallet } from './hooks/useTokenWallet'
import { fetchTokens, MARKET_TOKENS } from './services/market'
import ErrorBoundary from './components/ErrorBoundary'
import { Icon, Mark } from './components/Icon'
import { ThemeToggle } from './components/ThemeToggle'
import { WalletButton } from './components/WalletButton'
import { About } from './pages/About'
import { Buy } from './pages/Buy'
import { Markets } from './pages/Markets'
import { Tip } from './pages/Tip'
import { Token } from './pages/Token'

const PAGES = [['tip', 'Tip'], ['buy', 'Buy'], ['token', 'Token'], ['markets', 'Markets'], ['about', 'About']]
const loadMarket = (signal) => fetchTokens(MARKET_TOKENS, signal)

function App() {
  const { theme } = useTheme()
  const route = useRoute()
  const { mint, error: mintError } = useMint()
  const wallet = useTokenWallet()
  const market = useLoad(loadMarket, 30_000)
  const page = PAGES.some(([id]) => id === route) ? route : 'tip'

  return (
    <>
    <ToastContainer theme={theme} position="top-right" />
    <div className="md:grid md:min-h-screen md:grid-cols-[12.5rem_1fr]">
      <nav aria-label="Main" className="nav">
        <a href="#/tip" className="hidden items-center gap-2.5 px-2 pb-5 font-display text-xl font-bold md:flex"><Mark /> Gladtip</a>
        {PAGES.map(([id, label]) => (
          <a key={id} href={`#/${id}`} className="nav-link" aria-current={page === id ? 'page' : undefined}><Icon name={id} /> {label}</a>
        ))}
      </nav>
      <div className="min-w-0 pb-24 md:pb-8">
        <header className="flex items-center gap-2 border-b border-(--line) px-4 py-2.5">
          <span className="flex items-center gap-2 font-display text-lg font-bold md:hidden"><Mark /> Gladtip</span>
          {!IS_MAINNET && <span className="hidden rounded-lg bg-(--warn-soft) px-2.5 py-1 text-sm font-medium text-(--warn) md:block">Devnet test: tokens have no value</span>}
          <span className="ml-auto flex items-center gap-1"><ThemeToggle /><WalletButton /></span>
        </header>
        {!IS_MAINNET && <p className="bg-(--warn-soft) px-4 py-2 text-center text-sm font-medium text-(--warn) md:hidden">Devnet test: tokens have no value</p>}
        <main className="mx-auto grid max-w-6xl gap-4 p-4 md:p-6">
          <ErrorBoundary key={page}>
            {page === 'tip' && <Tip wallet={wallet} mint={mint} market={market} />}
            {page === 'buy' && <Buy onSwapped={wallet.refresh} />}
            {page === 'token' && <Token mint={mint} mintError={mintError} />}
            {page === 'markets' && <Markets market={market} />}
            {page === 'about' && <About />}
          </ErrorBoundary>
        </main>
        <footer className="muted mx-auto max-w-6xl px-4 text-sm md:px-6">Gladtip is not an investment product and nothing here is financial advice.</footer>
      </div>
    </div>
    </>
  )
}

export default App
