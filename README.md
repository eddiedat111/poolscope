# PoolScope — Solana LP Planner

**Plan a Solana liquidity position with the math shown.** Pick a pool, set
your deposit and price range, and PoolScope estimates fee income from real
pool volume history, impermanent loss vs HODL, and the price moves where
you break even. Every number on screen lists its assumptions — no
black-box APRs.

Built for the **CoinGecko Long Tail Hackathon** (Superteam Earn),
**Trading & Financial Markets** track. The track's lens: *are the numbers
right, and is the risk handled?* — PoolScope is designed around exactly
that question.

![Trending Solana pools](public/screenshots/screenshot-trending.png)
![LP position planner](public/screenshots/screenshot-planner.png)
![Compare pools for a token](public/screenshots/screenshot-compare.png)
![Token risk panel — live Solana RPC reads](public/screenshots/screenshot-risk.png)

## What it does

1. **Pool discovery** — trending Solana pools and search by token name,
   symbol, or pool address, via the CoinGecko Onchain API
   (`/onchain/networks/solana/trending_pools`, `/onchain/search/pools`).
2. **LP position planner** — for any pool:
   - Deposit (USD), fee tier, full-range or concentrated (CLMM) position,
     price range, and fee-history window are all user inputs.
   - **Fee income estimate** from daily OHLCV volume history
     (`/onchain/networks/solana/pools/{address}/ohlcv/day`).
   - **Impermanent loss vs HODL** — exact closed form for full-range,
     sqrt-price formulas for CLMM.
   - **Net vs HODL curve**, sensitivity table (−50% … +100%), and
     **breakeven price moves** (where fees exactly offset IL).
   - Entry composition: exact token amounts your deposit buys.
3. **Compare mode** — all pools for one token side by side: TVL, 24h
   volume, volume/TVL (fee efficiency), estimated fee APR, and IL at
   ±25%/±50%.
4. **Solana risk panel** — live read-only RPC reads via
   `@solana/web3.js`: mint/freeze authority status, decimals, supply,
   token program (SPL vs Token-2022), and which DEX program owns the
   pool account, with Solscan links.

Every screen that shows CoinGecko data carries the attribution
**"Data by Coingecko API"**.

## Quick start

Requires Node.js ≥ 22.

```bash
npm install
cp .env.example .env   # then set COINGECKO_API_KEY in .env
npm run dev            # http://localhost:3000
```

### API key

- Get a key at https://www.coingecko.com/en/api/pricing. Long Tail
  hackathon builders get the **Analyst plan free until 2026-12-31** via
  the Builder Kit form.
- Put it in `.env` as `COINGECKO_API_KEY=...`. **Never commit `.env`** —
  it is gitignored. A leaked key disqualifies the entry.
- Demo keys: keep `COINGECKO_API_BASE=https://api.coingecko.com/api/v3`.
  Pro/Analyst keys: set
  `COINGECKO_API_BASE=https://pro-api.coingecko.com/api/v3`. The auth
  header (`x-cg-demo-api-key` vs `x-cg-pro-api-key`) is selected
  automatically from the base URL; override with `COINGECKO_API_HEADER`
  if needed.
- Optional: `SOLANA_RPC_URL` (defaults to the public mainnet-beta RPC).

**No key?** The app still boots and shows clearly-labeled **SAMPLE
DATA** fixtures with a banner explaining how to enable live data. The
Solana risk panel works without a CoinGecko key (public RPC).

### Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm run start      # production server
npm test           # unit tests for the LP math engine
npm run typecheck  # TypeScript check
```

## How the numbers are computed

Conventions: pair = base token X, quote token Y; price **P = Y per X**;
USD values use the quote token's USD price.

### Impermanent loss (full-range, x·y=k)

For a price move ratio `r = P1/P0`:

```
LP value / HODL value = 2·√r / (1 + r)
IL = 2·√r / (1 + r) − 1
```

Checks: 2× → −5.72%, 4× → −20%, 0.5× → −5.72% (unit-tested).

### Concentrated liquidity (CLMM)

Standard sqrt-price formulas (Uniswap v3 model). For liquidity `L` in
range `[Pa, Pb]` at price `P`:

```
amountX = L · (√Pb − √P) / (√P · √Pb)   (in range)
amountY = L · (√P − √Pa)                 (in range)
```

Below the range the position is 100% token X; above it, 100% token Y.
A position is opened by solving `L` from the deposit value at the entry
price, so entry value equals the deposit exactly. IL at any later price
is `position value / HODL value − 1` with entry amounts held fixed.

### Fee income

```
fees = Σ over daily bars of  volumeUsd(day) × feeTier × deposit / (TVL + deposit)
```

- Volume history comes from CoinGecko daily OHLCV (USD).
- TVL is today's `reserve_in_usd`, held constant (stated in the UI).
- For CLMM positions, a day only earns fees if its **close** was inside
  the range (daily-close approximation, stated in the UI).
- Fee APR is simple (not compounded): `fees/deposit × 365/windowDays`.
- The fee tier is user-selected because CoinGecko does not publish pool
  fee tiers — it is labeled as an assumption everywhere it is used.

### Breakeven

The price ratios (above and below entry) where
`LP value + estimated fees − HODL value = 0`, found by bisection.
Fees are held constant across price scenarios (stated simplification).

### What is NOT modeled

Gas, entry/exit swap fees, slippage, MEV, token incentive rewards,
TVL changes, and volume changes. Estimates only — not financial advice.

## Solana integration

`lib/solana.ts` uses `@solana/web3.js` (read-only, no wallet):

- **Mint parsing**: reads the 82-byte SPL Mint layout directly from
  account data — mint authority, freeze authority, decimals, supply —
  and identifies SPL Token vs Token-2022 by owner program.
- **Pool account**: identifies the owning DEX program (Raydium AMM/CLMM,
  Orca Whirlpools, Meteora DLMM/Pools, PumpSwap, …).
- Solscan links for every address.

## Architecture

```
app/
  page.tsx                 Trending pools + search
  pool/[address]/          Pool detail, price chart, planner, risk panel
  compare/                 Side-by-side pool comparison for a token
  api/                     Server routes (CoinGecko key stays server-side)
lib/
  lpmath.ts                Pure LP math (IL, CLMM, fees, breakeven) — tested
  coingecko.ts             CoinGecko Onchain API client + parsers
  solana.ts                Solana RPC reads (mint/account)
  sample.ts                Labeled sample fixtures (no-key mode)
test/lpmath.test.ts        Unit tests (26 tests, textbook values)
```

## Demo

**▶ Demo video (2:14):** https://raw.githubusercontent.com/eddiedat111/poolscope/master/demo.mp4

See [DEMO.md](./DEMO.md) for the ≤3-minute walkthrough script.

## License

MIT
