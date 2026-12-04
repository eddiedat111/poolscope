/**
 * LP math engine — pure functions, no I/O. Everything here is unit-tested
 * in test/lpmath.test.ts against textbook values.
 *
 * Conventions
 * -----------
 * - Pair: token X (base) and token Y (quote).
 * - Price P = units of Y per 1 unit of X.
 * - "Value in Y" of a position holding (x, y) at price P is x*P + y.
 * - USD conversions use the quote token's USD price.
 *
 * Models
 * ------
 * 1. Full-range constant-product (Uniswap v2 style, x*y=k):
 *      LP value / HODL value = 2*sqrt(r) / (1 + r),  r = P1/P0
 *      IL = 2*sqrt(r)/(1+r) - 1
 * 2. Concentrated liquidity (Uniswap v3 style) over [Pa, Pb]:
 *      amountX(L,P) and amountY(L,P) follow the standard sqrt-price formulas.
 * 3. Fee income: sum over daily bars of volumeUsd * feeTier * poolShare,
 *    where poolShare = deposit / (TVL + deposit). For concentrated
 *    positions a day only earns fees when its close is inside the range
 *    (approximation — stated in the UI).
 */

import type { OhlcvBar } from "./types";

// ---------------------------------------------------------------------------
// Full-range constant product
// ---------------------------------------------------------------------------

/** LP value divided by HODL value for a price move ratio r = P1/P0. */
export function lpValueRatioFullRange(r: number): number {
  if (!(r > 0)) throw new Error(`price ratio must be > 0, got ${r}`);
  return (2 * Math.sqrt(r)) / (1 + r);
}

/**
 * Impermanent loss vs HODL as a fraction (e.g. -0.0572 = -5.72%).
 * Textbook checks: r=2 → -5.72%, r=4 → -20%, r=0.5 → -5.72%.
 */
export function ilFullRange(r: number): number {
  return lpValueRatioFullRange(r) - 1;
}

// ---------------------------------------------------------------------------
// Concentrated liquidity (CLMM)
// ---------------------------------------------------------------------------

export interface ClmmPosition {
  /** Liquidity L. */
  liquidity: number;
  /** Token X amount held at entry price. */
  amountX: number;
  /** Token Y amount held at entry price. */
  amountY: number;
  entryPrice: number;
  lowerPrice: number;
  upperPrice: number;
}

/** Token amounts a position with liquidity L holds at price P. */
export function clmmAmountsAtPrice(
  liquidity: number,
  price: number,
  lowerPrice: number,
  upperPrice: number,
): { amountX: number; amountY: number } {
  if (!(price > 0) || !(lowerPrice > 0) || !(upperPrice > lowerPrice)) {
    throw new Error("invalid price or range");
  }
  const sP = Math.sqrt(price);
  const sPa = Math.sqrt(lowerPrice);
  const sPb = Math.sqrt(upperPrice);
  if (price <= lowerPrice) {
    // Entirely in token X.
    return { amountX: liquidity * (1 / sPa - 1 / sPb), amountY: 0 };
  }
  if (price >= upperPrice) {
    // Entirely in token Y.
    return { amountX: 0, amountY: liquidity * (sPb - sPa) };
  }
  return {
    amountX: (liquidity * (sPb - sP)) / (sP * sPb),
    amountY: liquidity * (sP - sPa),
  };
}

/**
 * Open a CLMM position worth `depositValueY` (value in Y units) at price P0.
 * Amounts are linear in L, so L = deposit / value-per-unit-L.
 */
export function clmmOpenPosition(
  depositValueY: number,
  entryPrice: number,
  lowerPrice: number,
  upperPrice: number,
): ClmmPosition {
  if (!(depositValueY > 0)) throw new Error("deposit must be > 0");
  const per = clmmAmountsAtPrice(1, entryPrice, lowerPrice, upperPrice);
  const valuePerL = per.amountX * entryPrice + per.amountY;
  if (!(valuePerL > 0)) throw new Error("range yields zero value at entry price");
  const liquidity = depositValueY / valuePerL;
  const { amountX, amountY } = clmmAmountsAtPrice(
    liquidity,
    entryPrice,
    lowerPrice,
    upperPrice,
  );
  return { liquidity, amountX, amountY, entryPrice, lowerPrice, upperPrice };
}

/** Position value in Y units at price P1. */
export function clmmValueAtPrice(pos: ClmmPosition, price: number): number {
  const { amountX, amountY } = clmmAmountsAtPrice(
    pos.liquidity,
    price,
    pos.lowerPrice,
    pos.upperPrice,
  );
  return amountX * price + amountY;
}

/** HODL value in Y units at price P1 (entry amounts held untouched). */
export function hodlValueAtPrice(pos: ClmmPosition, price: number): number {
  return pos.amountX * price + pos.amountY;
}

/** IL vs HODL as a fraction for a CLMM position at price P1. */
export function clmmIl(pos: ClmmPosition, price: number): number {
  const hodl = hodlValueAtPrice(pos, price);
  if (!(hodl > 0)) return 0;
  return clmmValueAtPrice(pos, price) / hodl - 1;
}

/**
 * Full-range position: a CLMM position over an extremely wide range.
 * Liquidity is solved from the value equation (via clmmOpenPosition), so
 * the entry value equals the deposit exactly and the 50/50 value split
 * holds; IL matches the closed-form full-range formula to ~1e-6.
 */
export function fullRangePosition(
  depositValueY: number,
  entryPrice: number,
): ClmmPosition {
  return clmmOpenPosition(
    depositValueY,
    entryPrice,
    entryPrice / 1e12,
    entryPrice * 1e12,
  );
}

// ---------------------------------------------------------------------------
// Fee estimation from OHLCV history
// ---------------------------------------------------------------------------

export interface FeeDay {
  timestamp: number;
  volumeUsd: number;
  feeUsd: number;
  /** Whether the day's close was inside the position range (CLMM only). */
  inRange: boolean;
}

export interface FeeEstimate {
  perDay: FeeDay[];
  totalFeesUsd: number;
  /** deposit / (TVL + deposit) */
  poolShare: number;
  avgDailyVolumeUsd: number;
  /** Simple (non-compounded) APR: fees/deposit * 365/windowDays. */
  feeApr: number;
  windowDays: number;
  /** Fraction of days whose close was inside the range (1 for full-range). */
  inRangeFraction: number;
}

export interface FeeEstimateInput {
  bars: OhlcvBar[];
  /** Fee tier as a fraction, e.g. 0.0025 for 0.25%. */
  feeTier: number;
  depositUsd: number;
  tvlUsd: number;
  /** Optional CLMM range in USD price of the base token. */
  rangeUsd?: { lower: number; upper: number } | null;
}

export function estimateFees(input: FeeEstimateInput): FeeEstimate {
  const { bars, feeTier, depositUsd, tvlUsd, rangeUsd } = input;
  if (!(feeTier >= 0)) throw new Error("feeTier must be >= 0");
  if (!(depositUsd > 0)) throw new Error("deposit must be > 0");
  if (!(tvlUsd > 0)) throw new Error("TVL must be > 0");

  const poolShare = depositUsd / (tvlUsd + depositUsd);
  const sorted = [...bars].sort((a, b) => a.timestamp - b.timestamp);

  const perDay: FeeDay[] = sorted.map((bar) => {
    const inRange = rangeUsd
      ? bar.close >= rangeUsd.lower && bar.close <= rangeUsd.upper
      : true;
    const feeUsd = inRange ? bar.volumeUsd * feeTier * poolShare : 0;
    return { timestamp: bar.timestamp, volumeUsd: bar.volumeUsd, feeUsd, inRange };
  });

  const totalFeesUsd = perDay.reduce((s, d) => s + d.feeUsd, 0);
  const totalVolume = perDay.reduce((s, d) => s + d.volumeUsd, 0);
  const windowDays = perDay.length;
  const avgDailyVolumeUsd = windowDays > 0 ? totalVolume / windowDays : 0;
  const feeApr =
    windowDays > 0 ? (totalFeesUsd / depositUsd) * (365 / windowDays) : 0;
  const inRangeFraction =
    windowDays > 0 ? perDay.filter((d) => d.inRange).length / windowDays : 0;

  return {
    perDay,
    totalFeesUsd,
    poolShare,
    avgDailyVolumeUsd,
    feeApr,
    windowDays,
    inRangeFraction,
  };
}

// ---------------------------------------------------------------------------
// Net PnL, sensitivity, breakeven
// ---------------------------------------------------------------------------

export interface SensitivityRow {
  /** Price move ratio r = P1/P0. */
  ratio: number;
  priceChangePct: number;
  ilPct: number;
  lpValueUsd: number;
  hodlValueUsd: number;
  feesUsd: number;
  /** LP value + fees − HODL value. */
  netVsHodlUsd: number;
  /** LP value + fees − initial deposit. */
  netVsDepositUsd: number;
}

export interface PlanInput {
  depositUsd: number;
  /** P0: quote units per base unit at entry. */
  entryPrice: number;
  /** Quote token USD price (to convert Y values to USD). */
  quotePriceUsd: number;
  /** null = full-range; otherwise CLMM range in P units. */
  range: { lower: number; upper: number } | null;
  /** Estimated total fees over the window (USD), held constant across rows. */
  feesUsd: number;
}

/** Build the position for a plan (full-range or CLMM). */
export function openPlanPosition(input: PlanInput): ClmmPosition {
  const depositValueY = input.depositUsd / input.quotePriceUsd;
  if (input.range) {
    return clmmOpenPosition(
      depositValueY,
      input.entryPrice,
      input.range.lower,
      input.range.upper,
    );
  }
  return fullRangePosition(depositValueY, input.entryPrice);
}

/**
 * LP and HODL values (in Y units) at a price ratio.
 * Full-range plans use the exact closed-form ratio; CLMM plans use the
 * position's sqrt-price formulas.
 */
function planValuesY(
  input: PlanInput,
  pos: ClmmPosition,
  ratio: number,
): { lpY: number; hodlY: number } {
  const p1 = input.entryPrice * ratio;
  const hodlY = hodlValueAtPrice(pos, p1);
  const lpY = input.range
    ? clmmValueAtPrice(pos, p1)
    : hodlY * lpValueRatioFullRange(ratio);
  return { lpY, hodlY };
}

export function sensitivityTable(
  input: PlanInput,
  ratios: number[],
): SensitivityRow[] {
  const pos = openPlanPosition(input);
  return ratios.map((ratio) => {
    const { lpY, hodlY } = planValuesY(input, pos, ratio);
    const lpValueUsd = lpY * input.quotePriceUsd;
    const hodlValueUsd = hodlY * input.quotePriceUsd;
    const ilPct = hodlValueUsd > 0 ? (lpValueUsd / hodlValueUsd - 1) * 100 : 0;
    return {
      ratio,
      priceChangePct: (ratio - 1) * 100,
      ilPct,
      lpValueUsd,
      hodlValueUsd,
      feesUsd: input.feesUsd,
      netVsHodlUsd: lpValueUsd + input.feesUsd - hodlValueUsd,
      netVsDepositUsd: lpValueUsd + input.feesUsd - input.depositUsd,
    };
  });
}

export interface Breakeven {
  /** Price ratio above 1 where net-vs-HODL crosses 0, or null if none found. */
  upRatio: number | null;
  /** Price ratio below 1 where net-vs-HODL crosses 0, or null if none found. */
  downRatio: number | null;
}

/**
 * Find the price moves at which fees exactly offset IL (net vs HODL = 0).
 * Bisection over ratio in [1, 100] (up) and [0.001, 1] (down).
 */
export function breakevenRatios(input: PlanInput): Breakeven {
  const pos = openPlanPosition(input);
  const net = (ratio: number): number => {
    const { lpY, hodlY } = planValuesY(input, pos, ratio);
    return (lpY - hodlY) * input.quotePriceUsd + input.feesUsd;
  };

  // With (near-)zero fees, net vs HODL is <= 0 everywhere and exactly 0 at
  // the entry price, so there is no sign change to bisect — the breakeven
  // is the entry price itself.
  const tol = Math.max(1e-9, input.depositUsd * 1e-9);
  if (Math.abs(net(1)) <= tol) {
    return { upRatio: 1, downRatio: 1 };
  }

  const bisect = (lo: number, hi: number): number | null => {
    let fLo = net(lo);
    let fHi = net(hi);
    if (fLo === 0) return lo;
    if (fHi === 0) return hi;
    if (Math.sign(fLo) === Math.sign(fHi)) return null;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      const fMid = net(mid);
      if (Math.abs(fMid) < 1e-9) return mid;
      if (Math.sign(fMid) === Math.sign(fLo)) {
        lo = mid;
        fLo = fMid;
      } else {
        hi = mid;
        fHi = fMid;
      }
    }
    return (lo + hi) / 2;
  };

  return {
    upRatio: bisect(1, 100),
    downRatio: bisect(0.001, 1),
  };
}

/** Default sensitivity ratios: -50% … +100%. */
export const DEFAULT_RATIOS = [
  0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 1.0, 1.05, 1.1, 1.25, 1.5, 1.75, 2.0,
];
