"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  LineChart as LineChartIcon,
} from "lucide-react";
import type { DataSource, OhlcvBar, Pool } from "@/lib/types";
import type { MintInfo, AccountInfo } from "@/lib/solana";
import { fmtDate, fmtNum, fmtPct, fmtPrice, fmtUsd, shortAddr } from "@/lib/format";
import { LineChart } from "@/components/charts";
import {
  SampleBanner,
  ErrorBanner,
  Stat,
  Attribution,
  fetchApi,
} from "@/components/ui";
import Planner from "./Planner";

function AuthorityChip({ label, authority }: { label: string; authority: string | null }) {
  return authority ? (
    <span className="chip chip-warn">
      {label}: active ({shortAddr(authority)})
    </span>
  ) : (
    <span className="chip chip-ok">{label}: none</span>
  );
}

function MintPanel({ title, mint }: { title: string; mint: MintInfo | null }) {
  return (
    <div className="card">
      <h3>
        {mint && !mint.mintAuthority && !mint.freezeAuthority ? (
          <ShieldCheck size={16} color="#34d399" />
        ) : (
          <ShieldAlert size={16} color="#fbbf24" />
        )}
        {title}
      </h3>
      {mint ? (
        <div className="small" style={{ display: "grid", gap: 8 }}>
          <div>
            Mint:{" "}
            <a
              href={`https://solscan.io/token/${mint.address}`}
              target="_blank"
              rel="noreferrer"
              className="mono"
            >
              {shortAddr(mint.address, 6)} <ExternalLink size={12} />
            </a>
          </div>
          <div>
            Program: {mint.programName} · Decimals: {mint.decimals} · Supply:{" "}
            {fmtNum(mint.supplyUi, 0)}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <AuthorityChip label="Mint authority" authority={mint.mintAuthority} />
            <AuthorityChip label="Freeze authority" authority={mint.freezeAuthority} />
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Read live from Solana RPC. An active mint authority can inflate
            supply; an active freeze authority can freeze holder accounts.
          </p>
        </div>
      ) : (
        <p className="muted small">Mint info unavailable (RPC error or sample pool).</p>
      )}
    </div>
  );
}

export default function PoolPage() {
  const params = useParams<{ address: string }>();
  const address = params.address;

  const [pool, setPool] = useState<Pool | null>(null);
  const [bars, setBars] = useState<OhlcvBar[]>([]);
  const [source, setSource] = useState<DataSource>("live");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [baseMint, setBaseMint] = useState<MintInfo | null>(null);
  const [quoteMint, setQuoteMint] = useState<MintInfo | null>(null);
  const [poolAccount, setPoolAccount] = useState<AccountInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [poolRes, ohlcvRes] = await Promise.all([
          fetchApi<Pool | null>(`/api/pools/${address}`),
          fetchApi<OhlcvBar[]>(`/api/pools/${address}/ohlcv?days=90`),
        ]);
        if (cancelled) return;
        setSource(poolRes.source);
        if (poolRes.error) setError(poolRes.error);
        setPool(poolRes.data);
        setBars(ohlcvRes.data ?? []);
        if (poolRes.data) {
          const p = poolRes.data;
          const [bm, qm, pa] = await Promise.all([
            fetchApi<MintInfo | null>(`/api/solana/mint/${p.baseToken.address}`),
            fetchApi<MintInfo | null>(`/api/solana/mint/${p.quoteToken.address}`),
            fetchApi<AccountInfo | null>(`/api/solana/account/${p.address}`),
          ]);
          if (cancelled) return;
          setBaseMint(bm.data);
          setQuoteMint(qm.data);
          setPoolAccount(pa.data);
        }
      } catch {
        if (!cancelled) setError("Failed to load pool data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [address]);

  if (loading) return <p className="muted">Loading pool…</p>;
  if (!pool) {
    return (
      <div>
        <SampleBanner source={source} />
        {error && <ErrorBanner message={error} />}
        <p className="muted">Pool not found.</p>
        <Link href="/">
          <ArrowLeft size={14} /> Back to trending pools
        </Link>
      </div>
    );
  }

  return (
    <div>
      <Link href="/" className="small">
        <ArrowLeft size={14} style={{ verticalAlign: -2 }} /> Trending pools
      </Link>
      <h1 style={{ marginTop: 10 }}>
        {pool.name}{" "}
        <span className="chip" style={{ verticalAlign: "middle" }}>
          {pool.dexName}
        </span>
      </h1>
      <p className="small muted mono">
        Pool{" "}
        <a
          href={`https://solscan.io/account/${pool.address}`}
          target="_blank"
          rel="noreferrer"
        >
          {pool.address} <ExternalLink size={12} />
        </a>
        {poolAccount?.ownerName && (
          <>
            {" "}· owned by <strong>{poolAccount.ownerName}</strong> program
            (Solana RPC)
          </>
        )}
      </p>

      <SampleBanner source={source} />
      {error && <ErrorBanner message={error} />}

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <Stat label={`${pool.baseToken.symbol} price`} value={fmtPrice(pool.basePriceUsd)} assumes="CoinGecko spot price." />
        <Stat label="TVL (reserves)" value={fmtUsd(pool.reserveUsd)} assumes="CoinGecko reserve_in_usd." />
        <Stat label="Volume 24h" value={fmtUsd(pool.volume24hUsd)} assumes="CoinGecko volume_usd.h24." />
        <Stat
          label="24h change"
          value={fmtPct(pool.priceChange24hPct)}
          tone={(pool.priceChange24hPct ?? 0) >= 0 ? "pos" : "neg"}
          assumes="CoinGecko price_change_percentage.h24."
        />
        <Stat
          label="Vol / TVL (24h)"
          value={
            pool.reserveUsd > 0
              ? `${((pool.volume24hUsd / pool.reserveUsd) * 100).toFixed(1)}%`
              : "—"
          }
          assumes="Fee-efficiency proxy: higher = more fees per $ of TVL."
        />
        <Stat label="FDV" value={pool.fdvUsd ? fmtUsd(pool.fdvUsd) : "—"} assumes="Base token fully diluted valuation." />
      </div>

      <div className="card" style={{ marginBottom: 8 }}>
        <h3>
          <LineChartIcon size={16} /> {pool.baseToken.symbol} price — daily closes (90d)
        </h3>
        <LineChart
          points={bars.map((b) => ({ x: b.timestamp, y: b.close }))}
          formatY={(v) => fmtPrice(v)}
          formatX={(v) => fmtDate(v)}
        />
        <Attribution />
      </div>

      <Planner pool={pool} bars={bars} />

      <h2>Token risk panel (Solana RPC, live)</h2>
      <div className="grid grid-2">
        <MintPanel title={`${pool.baseToken.symbol} mint`} mint={baseMint} />
        <MintPanel title={`${pool.quoteToken.symbol} mint`} mint={quoteMint} />
      </div>
    </div>
  );
}
