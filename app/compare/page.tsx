"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, GitCompareArrows } from "lucide-react";
import type { DataSource, Pool } from "@/lib/types";
import { ilFullRange } from "@/lib/lpmath";
import { fmtPct, fmtPrice, fmtUsd, shortAddr } from "@/lib/format";
import { SampleBanner, ErrorBanner, Attribution, fetchApi } from "@/components/ui";

const SOL_MINT = "So11111111111111111111111111111111111111112";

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

export default function ComparePage() {
  const [token, setToken] = useState(SOL_MINT);
  const [pools, setPools] = useState<Pool[]>([]);
  const [source, setSource] = useState<DataSource>("live");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [deposit, setDeposit] = useState(10_000);
  const [feeTier, setFeeTier] = useState(0.0025);

  const load = useCallback(async (addr: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<Pool[]>(`/api/tokens/${addr}/pools`);
      setPools(res.data ?? []);
      setSource(res.source);
      if (res.error) setError(res.error);
    } catch {
      setError("Failed to load pools for token.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(SOL_MINT);
  }, [load]);

  const rows = useMemo(() => {
    return pools
      .map((p) => {
        const share = p.reserveUsd > 0 ? deposit / (p.reserveUsd + deposit) : 0;
        // 24h-volume-based fee APR estimate (simple, not compounded).
        const dailyFees = p.volume24hUsd * feeTier * share;
        const apr = deposit > 0 ? (dailyFees / deposit) * 365 : 0;
        return {
          pool: p,
          share,
          apr,
          volTvl: p.reserveUsd > 0 ? p.volume24hUsd / p.reserveUsd : 0,
          il25: ilFullRange(1.25) * 100,
          il50: ilFullRange(1.5) * 100,
          ilDown50: ilFullRange(0.5) * 100,
        };
      })
      .sort((a, b) => b.volTvl - a.volTvl);
  }, [pools, deposit, feeTier]);

  const feeTierLabel =
    FEE_TIERS.find((t) => t.value === feeTier)?.label ?? `${feeTier * 100}%`;

  return (
    <div>
      <h1 style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <GitCompareArrows size={26} /> Compare pools for a token
      </h1>
      <p className="subtitle">
        Same token, different pools: which one pays LPs best per dollar of
        TVL? Sorted by 24h volume ÷ TVL (fee efficiency). IL columns are
        full-range and identical across pools by construction — what differs
        is how much fee income offsets them.
      </p>

      <SampleBanner source={source} />
      {error && <ErrorBanner message={error} />}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="grid grid-3">
          <div className="field" style={{ gridColumn: "span 2" }}>
            <label htmlFor="token">Token mint address</label>
            <input
              id="token"
              value={token}
              onChange={(e) => setToken(e.target.value.trim())}
              className="mono"
              placeholder="Solana mint address…"
            />
            <span className="hint">Defaults to wrapped SOL.</span>
          </div>
          <div className="field">
            <label htmlFor="dep">Deposit (USD)</label>
            <input
              id="dep"
              type="number"
              min={1}
              value={deposit}
              onChange={(e) => setDeposit(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
          <div className="field">
            <label htmlFor="tier">Assumed fee tier (all pools)</label>
            <select
              id="tier"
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
              One tier for all rows — open a pool to model its real tier.
            </span>
          </div>
          <div className="field" style={{ justifyContent: "flex-end" }}>
            <button className="btn" onClick={() => void load(token)}>
              Compare
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <p className="muted">Loading pools…</p>
      ) : rows.length === 0 ? (
        <p className="muted">No pools found for this token.</p>
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Pool</th>
                  <th>DEX</th>
                  <th>Price</th>
                  <th>TVL</th>
                  <th>Volume 24h</th>
                  <th>Vol / TVL</th>
                  <th>Est. fee APR*</th>
                  <th>IL +25%</th>
                  <th>IL +50%</th>
                  <th>IL −50%</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.pool.address}>
                    <td>
                      <strong>{r.pool.name}</strong>
                      <div className="small muted mono">
                        {shortAddr(r.pool.address, 6)}
                      </div>
                    </td>
                    <td>{r.pool.dexName}</td>
                    <td>{fmtPrice(r.pool.basePriceUsd)}</td>
                    <td>{fmtUsd(r.pool.reserveUsd)}</td>
                    <td>{fmtUsd(r.pool.volume24hUsd)}</td>
                    <td>{(r.volTvl * 100).toFixed(1)}%</td>
                    <td className={r.apr > 0.2 ? "pos" : ""}>
                      {(r.apr * 100).toFixed(1)}%
                    </td>
                    <td className="neg">{fmtPct(r.il25)}</td>
                    <td className="neg">{fmtPct(r.il50)}</td>
                    <td className="neg">{fmtPct(r.ilDown50)}</td>
                    <td>
                      <Link href={`/pool/${r.pool.address}`}>
                        Plan <ArrowRight size={14} style={{ verticalAlign: -2 }} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="small muted" style={{ marginTop: 12 }}>
        * APR estimate assumes the {feeTierLabel} tier on every pool, your{" "}
        {fmtUsd(deposit)} deposit added to current TVL, and today&apos;s 24h
        volume repeating for a year (simple, not compounded). IL is
        full-range constant-product: 2√r/(1+r) − 1. Open a pool for the full
        planner with historical volume, CLMM ranges, and breakevens.
      </p>
      <Attribution />
    </div>
  );
}
