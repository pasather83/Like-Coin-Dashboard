import {
  BaseSignerWalletAdapter, WalletConnectionError, WalletNotConnectedError, WalletReadyState,
  WalletSignTransactionError, WalletWindowClosedError, isVersionedTransaction,
} from '@solana/wallet-adapter-base'
import { PublicKey, Transaction, VersionedTransaction } from '@solana/web3.js'
import { IS_MAINNET, RPC_URL, SOCIAL_LOGIN_ID, explorerUrl } from '../config'

const SIGN = 'solana:signTransaction'
const CHAIN = IS_MAINNET ? 'solana:mainnet' : 'solana:devnet'

const start = async () => {
  const { Web3AuthNoModal } = await import('@web3auth/no-modal')
  const web3auth = new Web3AuthNoModal({
    clientId: SOCIAL_LOGIN_ID,
    web3AuthNetwork: IS_MAINNET ? 'sapphire_mainnet' : 'sapphire_devnet',
    chains: [{
      chainNamespace: 'solana',
      chainId: IS_MAINNET ? '0x65' : '0x67',
      rpcTarget: RPC_URL,
      displayName: IS_MAINNET ? 'Solana' : 'Solana Devnet',
      blockExplorerUrl: new URL(explorerUrl('tx', '')).origin,
      ticker: 'SOL',
      tickerName: 'Solana',
      decimals: 9,
      logo: '',
    }],
    // This site already finds installed wallets itself.
    multiInjectedProviderDiscovery: false,
    initialAuthenticationMode: 'connect-only',
    // Always show MetaMask's approval window. The default signs without asking.
    walletServicesConfig: { confirmationStrategy: 'modal' },
    disableAnalytics: true,
  })
  await web3auth.init()
  return web3auth
}

// Google and Facebook share one connection to MetaMask. It loads only when someone opens the wallet list.
let started
export const loadSocialLogin = () => {
  started ??= start().catch((error) => {
    started = undefined
    throw error
  })
  return started
}

/** Sign in with Google or Facebook. MetaMask Embedded Wallets creates the wallet and shows each approval. */
export class SocialWalletAdapter extends BaseSignerWalletAdapter {
  url = 'https://metamask.io/developer/embedded-wallets'
  supportedTransactionVersions = new Set(['legacy', 0])
  // Nothing to install, so it is always ready to use.
  readyState = WalletReadyState.Installed
  connecting = false
  publicKey = null
  #web3auth
  #wallet

  constructor({ provider, name, icon }) {
    super()
    this.provider = provider
    this.name = name
    this.icon = icon
  }

  async #open(getConnection) {
    if (this.connected || this.connecting) return
    this.connecting = true
    try {
      const web3auth = await loadSocialLogin()
      const connection = await getConnection(web3auth)
      if (!connection) return
      const wallet = connection.solanaWallet
      if (!wallet) throw new Error('No Solana wallet was returned.')
      const { accounts } = await wallet.features['standard:connect'].connect()
      if (!accounts.length) throw new Error('The wallet has no Solana address.')

      this.#web3auth = web3auth
      this.#wallet = wallet
      this.publicKey = new PublicKey(accounts[0].address)
      web3auth.on('disconnected', this.#closed)
      this.emit('connect', this.publicKey)
    } catch (cause) {
      const closed = /popup.*closed|closed.*popup/i.test(cause?.message)
      const error = closed ? new WalletWindowClosedError(cause.message, cause) : new WalletConnectionError(cause?.message, cause)
      this.emit('error', error)
      throw error
    } finally {
      this.connecting = false
    }
  }

  connect() {
    return this.#open(async (web3auth) => {
      // An earlier session may belong to the other sign-in, so start clean.
      if (web3auth.connected) await web3auth.logout()
      return web3auth.connectTo('auth', { authConnection: this.provider })
    })
  }

  /** On page load, resume an existing session. Never open a sign-in window by itself. */
  autoConnect() {
    return this.#open((web3auth) => (web3auth.connected ? web3auth.connection : null))
  }

  #closed = () => {
    this.#web3auth?.off('disconnected', this.#closed)
    this.#web3auth = undefined
    this.#wallet = undefined
    if (!this.publicKey) return
    this.publicKey = null
    this.emit('disconnect')
  }

  async disconnect() {
    const web3auth = this.#web3auth
    this.#closed()
    if (web3auth?.connected) await web3auth.logout()
  }

  async signTransaction(transaction) {
    try {
      const wallet = this.#wallet
      if (!wallet) throw new WalletNotConnectedError()
      const versioned = isVersionedTransaction(transaction)
      const [{ signedTransaction }] = await wallet.features[SIGN].signTransaction({
        account: wallet.accounts[0],
        chain: CHAIN,
        transaction: new Uint8Array(versioned ? transaction.serialize() : transaction.serialize({ requireAllSignatures: false, verifySignatures: false })),
      })
      return versioned ? VersionedTransaction.deserialize(signedTransaction) : Transaction.from(signedTransaction)
    } catch (cause) {
      const error = new WalletSignTransactionError(cause?.message, cause)
      this.emit('error', error)
      throw error
    }
  }
}
