import './polyfills'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { WalletContextProvider } from './contexts/WalletContext'
import { ThemeProvider } from './contexts/ThemeContext'
import App from './App.jsx'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <WalletContextProvider>
        <App />
        <Analytics />
      </WalletContextProvider>
    </ThemeProvider>
  </StrictMode>,
)
