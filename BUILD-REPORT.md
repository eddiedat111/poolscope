# BUILD-REPORT — PoolScope (CoinGecko Long Tail, Trading track)

Built 2026-12-05. Project: `~/workspace/coingecko-long-tail/lp-planner`.
Not pushed anywhere (local git only, per instructions).

## What was built

- **PoolScope**, an LP Position Planner for Solana pools, scaffolded from
  the locked `hackathon-a` template (Next 16.5.0, React 19.3.1,
  TypeScript, lucide-react) with `@solana/web3.js@3.2.1` added. EVM-only
  deps (hardhat/ethers/viem/OpenZeppelin) removed.
- **Pool discovery**: trending pools + search via CoinGecko Onchain API
  (network `solana`), pool detail, pools-by-token. Key only from
  `COINGECKO_API_KEY` env; base URL + auth header configurable
  (demo vs pro auto-detected). No key → app boots in clearly-labeled
  SAMPLE DATA mode with setup banner.
- **LP math engine** (`lib/lpmath.ts`, pure TS): full-range IL
  (2√r/(1+r)−1), CLMM sqrt-price position math, fee estimation from
  daily OHLCV volume (with in-range day filtering for CLMM), net PnL,
  breakeven bisection, sensitivity tables. Every displayed number shows
  its assumptions in the UI.
- **Compare mode**: pools for a token side by side (TVL, volume,
  vol/TVL, 24h-based fee APR estimate, IL at ±25%/±50%).
- **Solana integration**: `@solana/web3.js` read-only RPC — SPL mint
  layout parsing (mint/freeze authority, decimals, supply, Token vs
  Token-2022), pool account owner → DEX program identification, Solscan
  links.
- **UI**: home (trending + search), pool page (stats, price chart,
  planner with deposit/tier/range/window inputs, fee bar chart,
  net-vs-HODL curve, sensitivity table, assumptions panel, risk panel),
  compare page. Inline-SVG charts, no chart library. "Data by
  Coingecko API" attribution in footer + under charts.
- **Docs**: README.md (setup, formulas, assumptions, architecture),
  DEMO.md (≤3-min walkthrough script).
- **Git**: 4 logical commits. `.env` gitignored; no key anywhere in the
  repo (verified by grep).

## What was verified

- **Unit tests: 26/26 pass** (`npm test`, node:test via tsx). Covers
  textbook IL values (2× → −5.72%, 4× → −20%, 0.5× → −5.72%), CLMM
  amounts in/below/above range, wide-range ≈ full-range, fee math with
  hand-computed values, CLMM in-range fee filtering, breakeven
  (including zero-fee and no-downside-breakeven edge cases).
- **Typecheck clean** (`npm run typecheck`).
- **Production build passes** (`npm run build`); all 7 API routes +
  3 pages compile.
- **Runtime smoke tests** (production server):
  - No key → `/api/pools/trending` returns labeled sample data;
    `/api/solana/mint/<SOL>` returns **live** RPC data (decimals 9, no
    mint/freeze authority — correct for wrapped SOL).
  - Dummy key → clean 401 error envelope from CoinGecko, no crash.
  - Home/compare HTML contains "Data by Coingecko API".
- **Parser verified against a real CoinGecko response** captured live
  (keyless trending endpoint): 20 pools parsed; symbols fall back to
  pool-name parsing when `included` is absent.

## What still needs Giang's real API key to verify live

1. **Live CoinGecko data end-to-end** — trending/search/pool/OHLCV with
   `include=base_token,quote_token,dex` (token symbols/names/decimals
   come from `included`, which requires a key). The parser is verified
   against a real keyless response; the `included` path follows the
   documented JSON:API shape but has not been exercised with a key.
2. **OHLCV endpoint** (`/pools/{address}/ohlcv/day`) — key-gated; not
   yet called live. Response shape (`data.attributes.ohlcv_list`)
   follows CoinGecko docs.
3. **Analyst-plan base URL/header** — with the hackathon Analyst key,
   set `COINGECKO_API_BASE=https://pro-api.coingecko.com/api/v3` in
   `.env`; header auto-switches to `x-cg-pro-api-key`. Confirm once
   with the real key.
4. **Screenshots + demo video** — README has placeholders; record per
   DEMO.md after the key is in.

## Exact run commands

```bash
cd ~/workspace/coingecko-long-tail/lp-planner
npm install            # deps already installed; safe to re-run
cp .env.example .env   # set COINGECKO_API_KEY (and COINGECKO_API_BASE for Analyst)
npm run dev            # http://localhost:3000
npm test               # 26 unit tests
npm run build          # production build
npm run start          # production server
```

## Notes / blockers

- No blockers. One design decision to be aware of: CoinGecko does not
  publish pool fee tiers, so the tier is a user input labeled as an
  assumption (the honest choice for this track's judging lens).
- Sample-mode pool addresses are fictional; Solscan links for them will
  404 — expected, and the banner explains sample mode. Sample token
  mints (SOL/USDC/USDT) are real so the risk panel demonstrates live
  RPC reads even without a key.
