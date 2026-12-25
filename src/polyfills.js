import { Buffer } from 'buffer'

// The Solana libraries expect Node's Buffer to exist globally.
globalThis.Buffer = globalThis.Buffer || Buffer
