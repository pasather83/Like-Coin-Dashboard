import { PublicKey, clusterApiUrl } from '@solana/web3.js'

// Every VITE_ value is published in the site's code. Never put a private key here.
const DEVNET_MINT = '3Nx5eK8sZd8Sqa6fVqkwEP3j9Dt2PwkqctGBYHTaeyQT'
const env = import.meta.env

export const NETWORK = env.VITE_SOLANA_NETWORK || 'devnet'
if (!['devnet', 'mainnet-beta'].includes(NETWORK)) {
  throw new Error('VITE_SOLANA_NETWORK must be "devnet" or "mainnet-beta".')
}
export const IS_MAINNET = NETWORK === 'mainnet-beta'

// Refuse to start on mainnet with missing or test settings.
if (IS_MAINNET && (!env.VITE_LIKE_TOKEN_MINT || env.VITE_LIKE_TOKEN_MINT === DEVNET_MINT)) {
  throw new Error('Mainnet needs VITE_LIKE_TOKEN_MINT set to the mainnet token address.')
}
if (IS_MAINNET && !env.VITE_RPC_URL) {
  throw new Error('Mainnet needs VITE_RPC_URL set to an RPC provider address.')
}

export const LIKE_MINT = new PublicKey((IS_MAINNET && env.VITE_LIKE_TOKEN_MINT) || DEVNET_MINT)
export const RPC_URL = (IS_MAINNET && env.VITE_RPC_URL) || clusterApiUrl('devnet')

export const explorerUrl = (kind, id) =>
  `https://explorer.solana.com/${kind}/${id}${IS_MAINNET ? '' : '?cluster=devnet'}`
