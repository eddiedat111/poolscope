# PoolScope — 3-minute demo script

Target: ≤ 3:00. Record at 1080p, app running with a live CoinGecko key.
Hook in the first 3 seconds: open on the planner's net-vs-HODL curve
already rendered (pre-load a pool page), not on a blank home screen.

## 0:00–0:20 — The problem (hook)

> "Every LP dashboard shows you an APR. Almost none show you whether
> fees actually beat impermanent loss — or what they assumed. PoolScope
> plans a Solana LP position with the math shown."

On screen: pool page for a liquid SOL/USDC pool, net-vs-HODL curve
visible.

## 0:20–0:50 — Discovery

- Go to home: trending Solana pools (TVL, volume, vol/TVL).
- Search a token (e.g. "SOL"), open the top pool.
- Point at the price chart and stats. Note the "Data by Coingecko API"
  attribution.

## 0:50–1:50 — The planner (core)

- Set deposit $10,000, fee tier 0.25%, window 30 days, full-range.
- Read the headline numbers out loud **with their assumptions**:
  estimated fees, fee APR, breakeven moves up/down.
- Walk the sensitivity table: at +100% price, IL is −5.72%; fees offset
  part of it; net vs HODL is X.
- Switch to **Concentrated**, set range −30%/+30%: show fees rise
  (in-range days), IL curve steepens, breakeven band narrows. Point at
  the "days in range" stat and the dimmed out-of-range days in the fee
  chart.
- Scroll to the assumptions panel: "Every number lists what it assumes —
  fee tier, constant TVL, past volume. That's the point."

## 1:50–2:30 — Compare + risk

- Compare page: all SOL pools sorted by vol/TVL. "Same IL everywhere —
  what differs is fee efficiency. This pool pays ~2× the APR per dollar."
- Back on the pool page, risk panel: mint authority renounced, freeze
  authority none — read live from Solana RPC via web3.js, Solscan links.

## 2:30–3:00 — Close

> "PoolScope: CoinGecko Onchain data for pools and volume history,
> textbook LP math verified by unit tests, Solana RPC for token risk —
> and every estimate labeled with its assumptions. Run it from the
> README with your own key."

End card: repo URL + "Data by Coingecko API".

## Recording checklist

- [ ] `.env` has a working key (live data, no SAMPLE banner).
- [ ] Pre-open: home, one liquid pool (SOL/USDC), compare page (SOL).
- [ ] Browser zoom ~110%, window maximized.
- [ ] Numbers on screen will differ from this script — read what's shown.
