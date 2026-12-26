# Gladtip

Gladtip is a token on Solana for tipping people whose posts, work and ideas you enjoy.
The site currently runs on **Devnet**, where tokens have no value.

## What the site does

- Connects a visitor's own Solana wallet, or signs them in with Google or Facebook (MetaMask Embedded Wallets)
- Shows their balance and recent transfers
- Sends a tip to another wallet, approved in the visitor's wallet
- Lets a tip carry a short public note, stored on Solana
- Buys and sells GLADTIP for SOL and USDC (plus USDT, JUP and BONK on mainnet) through Raydium's public pools. The site checks each prepared swap before the wallet signs it
- Creates tip links that open the site with a wallet address filled in
- Shows supply, minting and freezing status read live from Solana
- Shows holders, token safety and live Solana prices (Jupiter and GeckoTerminal)

## Run it

```sh
yarn install
yarn dev
```

## Settings

See `.env.example`. With no settings it uses the Devnet test token. The mainnet
build refuses to start without a mainnet token address and an RPC provider address. Buying stays closed on mainnet until `VITE_TRADING=on`.

**Never put a private key in a `VITE_` setting.** Vite publishes those values in the site's code.

## Full launch

The [launch folder](launch/README.md) holds the full mainnet launch tool and the reviewer's guide. It has not been run on mainnet.

## Token-only script

`scripts/launch-token.mjs` creates the final token: 1 billion coins, minting permanently
off, no freezing. It only simulates unless you add `--send`, and uses Devnet by default.
Keep the wallet file outside this repository.

## Devnet rehearsals

These scripts only work on Devnet and only simulate unless you add `--send`.

- `scripts/send-test-tokens.mjs` sends test GLADTIP to a wallet.
- `scripts/rehearse-lock.mjs` runs the planned founder lock with Jupiter Lock, squeezed into about 5 minutes.
