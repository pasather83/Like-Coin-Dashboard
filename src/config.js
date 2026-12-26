import { PublicKey, clusterApiUrl } from '@solana/web3.js'

// Every VITE_ value is published in the site's code. Never put a private key here.
const DEVNET_MINT = '3wbHHph78KM1ZGVb1J9fkEcfbc2pX7PvMRyixWyDV8pp'
// Public Client ID of the MetaMask test project for Google and Facebook sign-in.
const DEVNET_SOCIAL_LOGIN_ID = 'BFBb-mLSiFDYHdnvBLA3d33tJNtNq1A517tvLkcWu75FL9zLagR4ODpQrjE9kuOmaQX9FHI_MSY2s2AGraBg8uw'
const env = import.meta.env

export const NETWORK = env.VITE_SOLANA_NETWORK || 'devnet'
if (!['devnet', 'mainnet-beta'].includes(NETWORK)) {
  throw new Error('VITE_SOLANA_NETWORK must be "devnet" or "mainnet-beta".')
}
export const IS_MAINNET = NETWORK === 'mainnet-beta'

// Refuse to start on mainnet with missing or test settings.
if (IS_MAINNET && (!env.VITE_TOKEN_MINT || env.VITE_TOKEN_MINT === DEVNET_MINT)) {
  throw new Error('Mainnet needs VITE_TOKEN_MINT set to the mainnet token address.')
}
if (IS_MAINNET && !env.VITE_RPC_URL) {
  throw new Error('Mainnet needs VITE_RPC_URL set to an RPC provider address.')
}

export const TOKEN_MINT = new PublicKey((IS_MAINNET && env.VITE_TOKEN_MINT) || DEVNET_MINT)
export const RPC_URL = (IS_MAINNET && env.VITE_RPC_URL) || clusterApiUrl('devnet')
// Test sign-ins must never create real wallets, so mainnet needs its own ID. Without one, sign-in is hidden.
export const SOCIAL_LOGIN_ID = IS_MAINNET ? env.VITE_SOCIAL_LOGIN_ID : DEVNET_SOCIAL_LOGIN_ID

// Buying and swapping stay hidden on mainnet until the founders turn them on.
export const TRADING_OPEN = !IS_MAINNET || env.VITE_TRADING === 'on'

export const explorerUrl = (kind, id) =>
  `https://explorer.solana.com/${kind}/${id}${IS_MAINNET ? '' : '?cluster=devnet'}`
