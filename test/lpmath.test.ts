import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  ilFullRange,
  lpValueRatioFullRange,
  clmmAmountsAtPrice,
  clmmOpenPosition,
  clmmValueAtPrice,
  hodlValueAtPrice,
  clmmIl,
  fullRangePosition,
  estimateFees,
  sensitivityTable,
  breakevenRatios,
  type PlanInput,
} from "../lib/lpmath";
import type { OhlcvBar } from "../lib/types";

const closeTo = (actual: number, expected: number, eps = 1e-6) =>
  assert.ok(
    Math.abs(actual - expected) < eps,
    `expected ${actual} ≈ ${expected} (±${eps})`,
  );

describe("full-range impermanent loss", () => {
  test("no price move → no IL", () => {
    closeTo(ilFullRange(1), 0, 1e-12);
  });

  test("price doubles (2x) → IL ≈ -5.72%", () => {
    // 2*sqrt(2)/3 - 1 = -0.05719…
    closeTo(ilFullRange(2), -0.0571909584, 1e-9);
  });

  test("price quadruples (4x) → IL = -20%", () => {
    // 2*2/5 - 1 = -0.2 exactly
    closeTo(ilFullRange(4), -0.2, 1e-12);
  });

  test("price halves (0.5x) → IL ≈ -5.72% (symmetric)", () => {
    closeTo(ilFullRange(0.5), ilFullRange(2), 1e-12);
  });

  test("+25% → IL ≈ -0.62%", () => {
    // 2*sqrt(1.25)/2.25 - 1 = -0.006192…
    closeTo(ilFullRange(1.25), -0.006192, 1e-6);
  });

  test("value ratio at 9x = 0.6", () => {
    // 2*3/10 = 0.6
    closeTo(lpValueRatioFullRange(9), 0.6, 1e-12);
  });

  test("rejects non-positive ratio", () => {
    assert.throws(() => ilFullRange(0));
    assert.throws(() => ilFullRange(-1));
  });
});

describe("CLMM amounts", () => {
  test("below range → all token X", () => {
    const { amountX, amountY } = clmmAmountsAtPrice(1000, 50, 100, 400);
    assert.equal(amountY, 0);
    // L*(1/sqrt(100) - 1/sqrt(400)) = 1000*(0.1 - 0.05) = 50
    closeTo(amountX, 50, 1e-9);
  });

  test("above range → all token Y", () => {
    const { amountX, amountY } = clmmAmountsAtPrice(1000, 500, 100, 400);
    assert.equal(amountX, 0);
    // L*(sqrt(400) - sqrt(100)) = 1000*(20 - 10) = 10000
    closeTo(amountY, 10000, 1e-9);
  });

  test("in range → both tokens, value matches L*(2*sqrt(P) - sqrt(Pa) - P/sqrt(Pb))", () => {
    const L = 1000;
    const P = 225;
    const { amountX, amountY } = clmmAmountsAtPrice(L, P, 100, 400);
    // amountX = L*(20-15)/(15*20) = 1000*5/300 = 16.666…
    closeTo(amountX, 1000 * (5 / 300), 1e-9);
    // amountY = L*(15-10) = 5000
    closeTo(amountY, 5000, 1e-9);
    closeTo(amountX * P + amountY, 16.6666667 * 225 + 5000, 1e-4);
  });
});

describe("CLMM position lifecycle", () => {
  const pos = clmmOpenPosition(10_000, 100, 80, 125); // $10k in Y units at P=100

  test("entry value equals deposit", () => {
    closeTo(clmmValueAtPrice(pos, 100), 10_000, 1e-6);
    closeTo(hodlValueAtPrice(pos, 100), 10_000, 1e-6);
  });

  test("IL at entry is 0", () => {
    closeTo(clmmIl(pos, 100), 0, 1e-9);
  });

  test("concentrated IL is worse than full-range for same move inside range", () => {
    const clmm = clmmIl(pos, 110); // +10%
    const full = ilFullRange(1.1);
    assert.ok(clmm < full, `CLMM IL ${clmm} should be < full-range ${full}`);
    assert.ok(clmm < 0);
  });

  test("above range: position is all Y, value capped at range top", () => {
    const vAtTop = clmmValueAtPrice(pos, 125);
    const vAbove = clmmValueAtPrice(pos, 200);
    closeTo(vAtTop, vAbove, 1e-6);
    // HODL keeps growing, so IL keeps worsening above the range.
    assert.ok(clmmIl(pos, 200) < clmmIl(pos, 125));
  });

  test("below range: position is all X", () => {
    const { amountY } = clmmAmountsAtPrice(
      pos.liquidity,
      50,
      pos.lowerPrice,
      pos.upperPrice,
    );
    assert.equal(amountY, 0);
  });

  test("very wide range ≈ full-range IL", () => {
    const wide = clmmOpenPosition(10_000, 100, 0.01, 1_000_000);
    closeTo(clmmIl(wide, 200), ilFullRange(2), 0.002);
    closeTo(clmmIl(wide, 50), ilFullRange(0.5), 0.002);
  });
});

describe("full-range position helper", () => {
  test("50/50 value split at entry", () => {
    const pos = fullRangePosition(10_000, 100);
    closeTo(pos.amountY, 5_000, 1e-9);
    closeTo(pos.amountX * 100, 5_000, 1e-9);
  });

  test("matches ilFullRange at 2x and 4x", () => {
    const pos = fullRangePosition(10_000, 100);
    closeTo(clmmIl(pos, 200), ilFullRange(2), 1e-5);
    closeTo(clmmIl(pos, 400), ilFullRange(4), 1e-5);
  });
});

describe("fee estimation", () => {
  const bars: OhlcvBar[] = [
    { timestamp: 1, open: 100, high: 110, low: 90, close: 100, volumeUsd: 1_000_000 },
    { timestamp: 2, open: 100, high: 110, low: 90, close: 100, volumeUsd: 2_000_000 },
    { timestamp: 3, open: 100, high: 110, low: 90, close: 100, volumeUsd: 3_000_000 },
  ];

  test("fees = volume * tier * share, summed", () => {
    const est = estimateFees({
      bars,
      feeTier: 0.0025,
      depositUsd: 10_000,
      tvlUsd: 990_000,
    });
    // share = 10000 / 1000000 = 0.01; total volume 6,000,000
    // fees = 6,000,000 * 0.0025 * 0.01 = 150
    closeTo(est.poolShare, 0.01, 1e-12);
    closeTo(est.totalFeesUsd, 150, 1e-9);
    closeTo(est.avgDailyVolumeUsd, 2_000_000, 1e-9);
    // APR = (150/10000) * (365/3) = 1.825
    closeTo(est.feeApr, 1.825, 1e-9);
    closeTo(est.inRangeFraction, 1, 1e-12);
  });

  test("CLMM: days closing outside range earn nothing", () => {
    const mixed: OhlcvBar[] = [
      { timestamp: 1, open: 100, high: 110, low: 90, close: 100, volumeUsd: 1_000_000 },
      { timestamp: 2, open: 200, high: 210, low: 190, close: 200, volumeUsd: 1_000_000 },
    ];
    const est = estimateFees({
      bars: mixed,
      feeTier: 0.01,
      depositUsd: 10_000,
      tvlUsd: 990_000,
      rangeUsd: { lower: 90, upper: 110 },
    });
    // Only day 1 earns: 1,000,000 * 0.01 * 0.01 = 100
    closeTo(est.totalFeesUsd, 100, 1e-9);
    closeTo(est.inRangeFraction, 0.5, 1e-12);
    assert.equal(est.perDay[1].feeUsd, 0);
  });

  test("zero fee tier → zero fees", () => {
    const est = estimateFees({ bars, feeTier: 0, depositUsd: 100, tvlUsd: 1000 });
    assert.equal(est.totalFeesUsd, 0);
  });
});

describe("sensitivity + breakeven", () => {
  const base: PlanInput = {
    depositUsd: 10_000,
    entryPrice: 100,
    quotePriceUsd: 1,
    range: null,
    feesUsd: 0,
  };

  test("at ratio 1, net vs HODL = fees, net vs deposit = fees", () => {
    const rows = sensitivityTable({ ...base, feesUsd: 250 }, [1]);
    closeTo(rows[0].netVsHodlUsd, 250, 1e-6);
    closeTo(rows[0].netVsDepositUsd, 250, 1e-6);
    closeTo(rows[0].ilPct, 0, 1e-9);
  });

  test("at 2x with no fees, net vs HODL = IL * HODL value", () => {
    const rows = sensitivityTable(base, [2]);
    // HODL at 2x: 50 X * 200 + 5000 Y = 15000; IL -5.719% → -857.86
    closeTo(rows[0].hodlValueUsd, 15_000, 1e-6);
    closeTo(rows[0].netVsHodlUsd, 15_000 * ilFullRange(2), 1e-4);
  });

  test("breakeven with zero fees is ratio 1 on both sides", () => {
    const be = breakevenRatios(base);
    // net(1)=0 exactly, bisection returns an endpoint ~1
    assert.ok(be.upRatio !== null && Math.abs(be.upRatio - 1) < 0.01);
    assert.ok(be.downRatio !== null && Math.abs(be.downRatio - 1) < 0.01);
  });

  test("with fees, breakeven moves outward", () => {
    const be = breakevenRatios({ ...base, feesUsd: 500 });
    assert.ok(be.upRatio !== null && be.upRatio > 1.1, `up=${be.upRatio}`);
    assert.ok(be.downRatio !== null && be.downRatio < 0.9, `down=${be.downRatio}`);
    // Verify net ≈ 0 at the found ratios.
    const rows = sensitivityTable({ ...base, feesUsd: 500 }, [
      be.upRatio!,
      be.downRatio!,
    ]);
    closeTo(rows[0].netVsHodlUsd, 0, 0.5);
    closeTo(rows[1].netVsHodlUsd, 0, 0.5);
  });

  test("huge fees → no downside breakeven within search range", () => {
    // Fees exceed the entire Y side of HODL (5000), so even at price→0
    // net vs HODL stays positive on the downside.
    const be = breakevenRatios({ ...base, feesUsd: 6_000 });
    assert.equal(be.downRatio, null);
  });
});
