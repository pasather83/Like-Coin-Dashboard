# Gladtip launch tool

Launches GLADTIP on Solana in five steps: shared wallet, token, locks, trading pool, clean-up.
Every step only simulates unless `--send` is added. On mainnet it also asks for a typed phrase.

**Nothing here has been run on mainnet.** It has been tested on a local copy of Solana only (see Tests).

## Files

| File | What it does | Review priority |
|---|---|---|
| `steps.mjs` | The split, schedules, order and every check | High |
| `programs.mjs` | The exact calls to Metaplex, Jupiter Lock and Raydium | High |
| `launch.mjs` | Command line, Solana connection and confirmation | Medium |
| `rehearse-local.mjs` | The full test | Medium |
| `get-programs.mjs` | Downloads the public mainnet programs for the test | Low |

## Set up

Needs Node 18 or newer. Keep this folder out of OneDrive, Dropbox and GitHub once it holds a launch wallet.

1. `npm ci`
2. Copy `plan.example.json` to `plan.json` and fill it in. Use a new wallet for each founder.
3. `node launch.mjs new-wallet`, then fund that address with about 17.5 SOL.
4. For mainnet, set `GLADTIP_RPC` to a private Solana connection.

## Run

Run each step without `--send` first and compare every address with the founders by phone or in person.

| Step | What it does | Can it be undone? |
|---|---|---|
| `node launch.mjs check` | Lists every address and what is done | Changes nothing |
| `node launch.mjs treasury` | Creates the 2-of-3 Squads wallet and sends it 0.01 SOL | Costs fees only |
| *Founders, in Squads* | Two tiny test payments. All three founders must approve at least one | |
| `node launch.mjs token` | Creates 1 billion coins, minting and freezing off | No |
| `node launch.mjs locks` | Creates six locks and moves the first users' coins | **No** |
| `node launch.mjs pool` | Opens the pool, then locks the deposit | **No** |
| `node launch.mjs finish` | Sends leftover SOL to the treasury | By 2 of 3 founders |

- Run `token` and `locks` back to back. In between, the launch wallet file controls every coin.
- If a step stops half-way, run `check`, then run the same step again. It only does what is missing.
- Do not edit `plan.json` or lose the launch wallet file until `check` shows everything as DONE.

## Where the coins go

| Coins | To | Release |
|---:|---|---|
| 120M / 40M / 40M | Philip / Barney / Robbie | Nothing for 12 months, then 36 monthly parts |
| 200M | Shared wallet: treasury | 48 monthly parts |
| 400M | Shared wallet: community | 60 monthly parts |
| 50M | Shared wallet: contributors | Nothing for 12 months, then 24 monthly parts |
| 50M | Shared wallet: first users | Not locked; needs 2 of 3 approvals |
| 100M | Raydium pool, with 17 SOL | Deposit locked forever |

A month is 30.4375 days. No lock can be cancelled or redirected. The first part arrives one month after the quiet period ends.

## What protects each step

- All new addresses are derived from the launch wallet key, so a repeated step meets the existing address and cannot run twice.
- Before doing anything, each step reads Solana and compares what exists with the plan. Any difference stops it.
- The token cannot be created until all three founder wallets have approved a completed Squads payment.
- The pool cannot open until all six locks are on Solana with the right owner, amount and dates.
- The tool stops if Raydium or Squads charge more than 0.2 SOL, or if Raydium's fee tier changes.
- Mainnet refuses the exposed and test wallets, the old hosting address, and a plan without named sign-offs.

## Known limits

- The lock, Squads, Metaplex and Raydium programs belong to others and could have faults or be changed by their owners.
- Two founders acting together control the treasury, community, contributor and first-user coins once released.
- If a founder loses their wallet, their locked coins are lost.
- Opening the pool and locking it are two transactions. If the second fails, run the step again at once.
- Automated traders may buy within seconds of the pool opening.
- The Squads website has not been tried with a wallet made by this tool. The test payments will show whether it works before any token exists.
- Collecting released coins and trading fees for the shared wallets works in the test, but has not been tried through any website. It needs a larger processing limit (600,000 units).
- The sign-off fields only record what someone typed. They prove nothing.

## Tests

Linux or macOS (or Ubuntu on Windows), after `npm ci`:

    node get-programs.mjs
    npm test

If it says "Cannot find native binding" on Linux, npm skipped part of the simulator. Run this, then test again:

    npm install --no-save litesvm-linux-x64-gnu@0.3.3

It runs the real mainnet programs, downloaded that day, on a private simulated network with the real amounts. It covers bad plans,
wrong order, lost connections, changed plans, single approvals, trading, fee collection and all 60 months of releases.

It does not cover network congestion, the typed confirmation, wallets' own screens, or other people trading at the same time.

## Questions for the reviewer

1. Do the shares, dates and destinations in `steps.mjs` match the whitepaper and the founders' contract?
2. Are the calls in `programs.mjs` correct against each program's current mainnet version?
3. Can any step run twice, run out of order, or leave coins somewhere unexpected?
4. Could the launch wallet file, or one founder alone, take coins at any point after the locks?
5. Is it acceptable that the lock, Squads and Raydium programs can be upgraded by their owners?
