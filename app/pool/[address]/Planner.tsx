"use client";

import { useMemo, useState } from "react";
import { Calculator, Scale } from "lucide-react";
import type { OhlcvBar, Pool } from "@/lib/types";
import {
  DEFAULT_RATIOS,
  breakevenRatios,
  estimateFees,
  openPlanPosition,
  sensitivityTable,
  type PlanInput,
} from "@/lib/lpmath";
import { fmtDate, fmtNum, fmtPct, fmtUsd, fmtUsdFull } from "@/lib/format";
import { BarChart, NetCurveChart } from "@/components/charts";
import { Stat } from "@/components/ui";

const FEE_TIERS = [
  { label: "0.01%", value: 0.0001 },
  { label: "0.05%", value: 0.0005 },
  { label: "0.10%", value: 0.001 },
  { label: "0.25%", value: 0.0025 },
  { label: "0.30%", value: 0.003 },
  { label: "0.50%", value: 0.005 },
  { label: "1.00%", value: 0.01 },
  { label: "2.00%", value: 0.02 },
];

const WINDOWS = [7, 14, 30, 60, 90];

/** Log-spaced ratios 0.2 … 3 for the net curve. */
const CURVE_RATIOS = Array.from({ length: 41 }, (_, i) =>
  Math.exp(Math.log(0.2) + (i / 40) * (Math.log(3) - Math.log(0.2))),
);

export default function Planner({
  pool,
  bars,
}: {
  pool: Pool;
  bars: OhlcvBar[];
}) {
  const [deposit, setDeposit] = useState(10_000);
  const [feeTier, setFeeTier] = useState(0.0025);
  const [mode, setMode] = useState<"full" | "clmm">("full");
  const [lowPct, setLowPct] = useState(-30);
  const [highPct, setHighPct] = useState(30);
  const [windowDays, setWindowDays] = useState(30);

  const calc = useMemo(() => {
    const windowBars = bars.slice(-windowDays);
    const p0 = pool.priceQuotePerBase;
    const rangeP =
      mode === "clmm"
        ? { lower: p0 * (1 + lowPct / 100), upper: p0 * (1 + highPct / 100) }
        : null;
    const rangeUsd =
      mode === "clmm"
        ? {
            lower: pool.basePriceUsd * (1 + lowPct / 100),
            upper: pool.basePriceUsd * (1 + highPct / 100),
          }
        : null;

    const fees = estimateFees({
      bars: windowBars,
      feeTier,
      depositUsd: deposit,
      tvlUsd: pool.reserveUsd,
      rangeUsd,
    });

    const plan: PlanInput = {
      depositUsd: deposit,
      entryPrice: p0,
      quotePriceUsd: pool.quotePriceUsd,
      range: rangeP,
      feesUsd: fees.totalFeesUsd,
    };
    const pos = openPlanPosition(plan);
    const rows = sensitivityTable(plan, DEFAULT_RATIOS);
    const curve = sensitivityTable(plan, CURVE_RATIOS).map((r) => ({
      ratio: r.ratio,
      net: r.netVsHodlUsd,
    }));
    const be = breakevenRatios(plan);
    return { windowBars, rangeP, rangeUsd, fees, pos, rows, curve, be };
  }, [bars, deposit, feeTier, mode, lowPct, highPct, windowDays, pool]);

  const { fees, pos, rows, curve, be } = calc;
  const dimmed = new Set(
    fees.perDay.map((d, i) => (d.inRange ? -1 : i)).filter((i) => i >= 0),
  );
  const feeTierLabel =
    FEE_TIERS.find((t) => t.value === feeTier)?.label ?? `${feeTier * 100}%`;

  return (
    <div>
      <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Calculator size={20} /> LP position planner
      </h2>

      {/* ---------- inputs ---------- */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="grid grid-3">
          <div className="field">
            <label htmlFor="deposit">Deposit (USD)</label>
            <input
              id="deposit"
              type="number"
              min={1}
              value={deposit}
              onChange={(e) => setDeposit(Math.max(1, Number(e.target.value) || 1))}
            />
            <span className="hint">Split optimally between both tokens at entry.</span>
          </div>
          <div className="field">
            <label htmlFor="feetier">Pool fee tier</label>
            <select
              id="feetier"
              value={feeTier}
              onChange={(e) => setFeeTier(Number(e.target.value))}
            >
              {FEE_TIERS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <span className="hint">
              CoinGecko does not publish the tier — pick the pool&apos;s actual
              tier. This is an assumption.
            </span>
          </div>
          <div className="field">
            <label htmlFor="window">Fee history window</label>
            <select
              id="window"
              value={windowDays}
              onChange={(e) => setWindowDays(Number(e.target.value))}
            >
              {WINDOWS.map((w) => (
                <option key={w} value={w}>
                  Last {w} days
                </option>
              ))}
            </select>
            <span className="hint">Daily volume from CoinGecko OHLCV.</span>
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <div className="seg" role="tablist" aria-label="Position type">
            <button
              className={mode === "full" ? "active" : ""}
              onClick={() => setMode("full")}
            >
              Full-range (x·y=k)
            </button>
            <button
              className={mode === "clmm" ? "active" : ""}
              onClick={() => setMode("clmm")}
            >
              Concentrated (CLMM)
            </button>
          </div>
          {mode === "clmm" && (
            <div className="grid grid-2" style={{ marginTop: 14 }}>
              <div className="field">
                <label htmlFor="low">Range lower (% vs current price)</label>
                <input
                  id="low"
                  type="number"
                  max={-1}
                  value={lowPct}
                  onChange={(e) =>
                    setLowPct(Math.min(-1, Number(e.target.value) || -1))
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="high">Range upper (% vs current price)</label>
                <input
                  id="high"
                  type="number"
                  min={1}
                  value={highPct}
                  onChange={(e) =>
                    setHighPct(Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ---------- headline numbers ---------- */}
      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <Stat
          label={`Est. fees (${windowDays}d)`}
          value={fmtUsdFull(fees.totalFeesUsd)}
          assumes={`Assumes ${feeTierLabel} tier, your ${fmtUsd(deposit)} is ${(
            fees.poolShare * 100
          ).toFixed(3)}% of TVL, past ${windowDays}d volume repeats.`}
        />
        <Stat
          label="Fee APR (simple)"
          value={`${(fees.feeApr * 100).toFixed(1)}%`}
          assumes={`Fees ÷ deposit × 365/${windowDays}. Not compounded; excludes IL.`}
        />
        <Stat
          label="Avg daily volume"
          value={fmtUsd(fees.avgDailyVolumeUsd)}
          assumes={`Mean of ${fees.windowDays} daily bars in window.`}
        />
        <Stat
          label="Entry composition"
          value={`${fmtNum(pos.amountX, 4)} ${pool.baseToken.symbol} + ${fmtNum(
            pos.amountY,
            2,
          )} ${pool.quoteToken.symbol}`}
          assumes={`At current price; ${fmtUsdFull(
            pos.amountX * pool.basePriceUsd,
          )} / ${fmtUsdFull(pos.amountY * pool.quotePriceUsd)} split.`}
        />
        <Stat
          label="Breakeven vs HODL (up)"
          value={be.upRatio ? fmtPct((be.upRatio - 1) * 100, 1) : "—"}
          assumes="Price rise where est. fees exactly offset IL."
        />
        <Stat
          label="Breakeven vs HODL (down)"
          value={be.downRatio ? fmtPct((be.downRatio - 1) * 100, 1) : "—"}
          assumes={
            be.downRatio
              ? "Price fall where est. fees exactly offset IL."
              : "Fees exceed max downside IL in searched range."
          }
        />
        {mode === "clmm" && (
          <Stat
            label="Days in range (window)"
            value={`${(fees.inRangeFraction * 100).toFixed(0)}%`}
            assumes="Share of days whose close was inside your range; out-of-range days earn 0 fees in this estimate."
            tone={fees.inRangeFraction < 0.5 ? "warn" : undefined}
          />
        )}
      </div>

      {/* ---------- charts ---------- */}
      <div className="grid grid-2" style={{ marginBottom: 16 }}>
        <div className="card">
          <h3>Estimated daily fees (USD)</h3>
          <BarChart
            bars={fees.perDay.map((d) => ({ x: d.timestamp, y: d.feeUsd }))}
            formatY={(v) => fmtUsd(v)}
            formatX={(v) => fmtDate(v)}
            dimmed={dimmed}
          />
          <p className="small muted">
            Daily volume × {feeTierLabel} × {(fees.poolShare * 100).toFixed(3)}%
            pool share.
            {mode === "clmm" && " Dimmed days closed outside your range (0 fees)."}
          </p>
        </div>
        <div className="card">
          <h3>Net vs HODL across price moves (USD)</h3>
          <NetCurveChart points={curve} formatY={(v) => fmtUsd(v)} />
          <p className="small muted">
            LP value + est. fees − HODL value. Fees held constant at{" "}
            {fmtUsdFull(fees.totalFeesUsd)} across all price paths (simplification).
          </p>
        </div>
      </div>

      {/* ---------- sensitivity table ---------- */}
      <div className="card" style={{ padding: 0, overflow: "hidden", marginBottom: 16 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Price move</th>
                <th>IL vs HODL</th>
                <th>LP value</th>
                <th>HODL value</th>
                <th>+ Fees</th>
                <th>Net vs HODL</th>
                <th>Net vs deposit</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.ratio}>
                  <td>{fmtPct(r.priceChangePct, 0)}</td>
                  <td className={r.ilPct < -0.01 ? "neg" : ""}>
                    {fmtPct(r.ilPct)}
                  </td>
                  <td>{fmtUsdFull(r.lpValueUsd)}</td>
                  <td>{fmtUsdFull(r.hodlValueUsd)}</td>
                  <td>{fmtUsdFull(r.feesUsd)}</td>
                  <td className={r.netVsHodlUsd >= 0 ? "pos" : "neg"}>
                    {fmtUsdFull(r.netVsHodlUsd)}
                  </td>
                  <td className={r.netVsDepositUsd >= 0 ? "pos" : "neg"}>
                    {fmtUsdFull(r.netVsDepositUsd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ---------- assumptions ---------- */}
      <div className="card">
        <h3>
          <Scale size={16} /> Assumptions behind every number above
        </h3>
        <ul className="assumptions">
          <li>
            Fee tier <strong>{feeTierLabel}</strong> (you selected it — CoinGecko
            does not publish pool fee tiers).
          </li>
          <li>
            Fee income = Σ daily volume × tier × deposit ÷ (TVL + deposit),
            over the last <strong>{windowDays} days</strong> of CoinGecko
            OHLCV. Past volume is not a promise of future volume.
          </li>
          <li>
            TVL held constant at today&apos;s reserves ({fmtUsd(pool.reserveUsd)}).
            If TVL grows, your share — and fees — shrink.
          </li>
          <li>
            {mode === "full"
              ? "Full-range constant-product model: IL = 2√r/(1+r) − 1."
              : "Concentrated-liquidity model (Uniswap v3 sqrt-price formulas). Fees only accrue on days closing inside the range (daily-close approximation)."}
          </li>
          <li>
            Fees are held constant across price scenarios in the table/curve;
            in reality volume correlates with volatility.
          </li>
          <li>
            Excludes gas, swap fees to enter/exit, slippage, MEV, and token
            incentive rewards. Quote-token USD price held constant.
          </li>
        </ul>
      </div>
    </div>
  );
}
