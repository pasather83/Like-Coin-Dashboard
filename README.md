<img src="./public/like-coin-banner.png" alt="Like Coin Banner" width="100%" />

# Like Coin (Solana)

LIKE is a token on Solana for tipping people whose posts, work and ideas you enjoy.
The site currently runs on **Devnet**, where tokens have no value.

## What the site does

- Connects a visitor's own Solana wallet
- Shows their LIKE balance and recent transfers
- Sends LIKE to another wallet, approved in the visitor's wallet
- Creates tip links that open the site with a wallet address filled in
- Shows supply, minting and freezing status read live from Solana

## Run it

```sh
yarn install
yarn dev
```

## Settings

See `.env.example`. With no settings it uses the Devnet test token. The mainnet
build refuses to start without a mainnet token address and an RPC provider address.

**Never put a private key in a `VITE_` setting.** Vite publishes those values in the site's code.
