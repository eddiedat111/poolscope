"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, TrendingUp, ArrowRight } from "lucide-react";
import type { Pool, DataSource } from "@/lib/types";
import { fmtPct, fmtPrice, fmtUsd, shortAddr } from "@/lib/format";
import { SampleBanner, ErrorBanner, Attribution, fetchApi } from "@/components/ui";

export default function HomePage() {
  const [pools, setPools] = useState<Pool[]>([]);
  const [source, setSource] = useState<DataSource>("live");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState(false);

  const loadTrending = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<Pool[]>("/api/pools/trending?page=1");
      setPools(res.data ?? []);
      setSource(res.source);
      if (res.error) setError(res.error);
    } catch {
      setError("Failed to load trending pools.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTrending();
  }, [loadTrending]);

  const onSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) {
      setSearched(false);
      void loadTrending();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<Pool[]>(
        `/api/pools/search?q=${encodeURIComponent(q)}`,
      );
      setPools(res.data ?? []);
      setSource(res.source);
      setSearched(true);
      if (res.error) setError(res.error);
    } catch {
      setError("Search failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1>Plan a Solana LP position — with the math shown</h1>
      <p className="subtitle">
        Pick a pool, set your deposit and range, and PoolScope estimates fee
        income from real pool volume history, impermanent loss vs HODL, and
        the price moves where you break even. Every number lists its
        assumptions — no black-box APRs.
      </p>

      <SampleBanner source={source} />
      {error && <ErrorBanner message={error} />}

      <form className="searchbar" onSubmit={onSearch}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search pools by token name, symbol, or pool address…"
          aria-label="Search pools"
        />
        <button className="btn" type="submit">
          <Search size={16} style={{ verticalAlign: -3 }} /> Search
        </button>
      </form>

      <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <TrendingUp size={20} />
        {searched ? "Search results" : "Trending Solana pools"}
      </h2>

      {loading ? (
        <p className="muted">Loading pools…</p>
      ) : pools.length === 0 ? (
        <p className="muted">No pools found.</p>
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Pool</th>
                  <th>DEX</th>
                  <th>Price</th>
                  <th>24h %</th>
                  <th>Volume 24h</th>
                  <th>TVL</th>
                  <th>Vol / TVL</th>
                  <th>FDV</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {pools.map((p) => (
                  <tr key={p.address}>
                    <td>
                      <strong>{p.name}</strong>
                      <div className="small muted mono">{shortAddr(p.address, 6)}</div>
                    </td>
                    <td>{p.dexName}</td>
                    <td>{fmtPrice(p.basePriceUsd)}</td>
                    <td className={(p.priceChange24hPct ?? 0) >= 0 ? "pos" : "neg"}>
                      {fmtPct(p.priceChange24hPct)}
                    </td>
                    <td>{fmtUsd(p.volume24hUsd)}</td>
                    <td>{fmtUsd(p.reserveUsd)}</td>
                    <td>
                      {p.reserveUsd > 0
                        ? `${((p.volume24hUsd / p.reserveUsd) * 100).toFixed(1)}%`
                        : "—"}
                    </td>
                    <td>{p.fdvUsd ? fmtUsd(p.fdvUsd) : "—"}</td>
                    <td>
                      <Link href={`/pool/${p.address}`}>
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

      <Attribution />
    </div>
  );
}
