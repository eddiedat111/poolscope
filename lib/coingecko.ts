/**
 * CoinGecko Onchain API client (server-side only).
 *
 * Auth: the API key comes ONLY from the COINGECKO_API_KEY environment
 * variable. Base URL from COINGECKO_API_BASE (default: public/demo API).
 * The auth header is auto-selected from the base URL
 * (x-cg-pro-api-key for pro-api.coingecko.com, x-cg-demo-api-key
 * otherwise) and can be overridden with COINGECKO_API_HEADER.
 *
 * When no key is configured, callers fall back to labeled sample data
 * (see lib/sample.ts) so the app still boots for judges.
 */

import type { OhlcvBar, Pool, TokenInfo } from "./types";

const NETWORK = "solana";
const INCLUDE = "base_token,quote_token,dex";

export function hasApiKey(): boolean {
  return Boolean(process.env.COINGECKO_API_KEY);
}

function apiBase(): string {
  return (
    process.env.COINGECKO_API_BASE ?? "https://api.coingecko.com/api/v3"
  ).replace(/\/$/, "");
}

function authHeaderName(): string {
  if (process.env.COINGECKO_API_HEADER) return process.env.COINGECKO_API_HEADER;
  return apiBase().includes("pro-api")
    ? "x-cg-pro-api-key"
    : "x-cg-demo-api-key";
}

export class CoinGeckoError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function cgFetch(path: string): Promise<unknown> {
  const key = process.env.COINGECKO_API_KEY;
  const headers: Record<string, string> = { accept: "application/json" };
  if (key) headers[authHeaderName()] = key;

  const res = await fetch(`${apiBase()}${path}`, {
    headers,
    // Market data changes constantly; never cache at the fetch layer.
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = (await res.json()) as {
        status?: { error_message?: string };
      };
      if (body?.status?.error_message) detail = body.status.error_message;
    } catch {
      /* keep statusText */
    }
    throw new CoinGeckoError(res.status, `CoinGecko API ${res.status}: ${detail}`);
  }
  return res.json();
}

// ---------------------------------------------------------------------------
// Response parsing (JSON:API style)
// ---------------------------------------------------------------------------

interface RawToken {
  id: string;
  type: string;
  attributes: {
    address?: string;
    name?: string;
    symbol?: string;
    decimals?: number;
    image_url?: string;
    coingecko_coin_id?: string;
  };
}

interface RawPool {
  id: string;
  type: string;
  attributes: Record<string, unknown>;
  relationships?: {
    base_token?: { data?: { id?: string } };
    quote_token?: { data?: { id?: string } };
    dex?: { data?: { id?: string } };
  };
}

function num(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return Number.isFinite(n) ? n : 0;
}

function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === "string" ? Number(v) : (v as number);
  return Number.isFinite(n) ? n : null;
}

/** "solana_<mint>" → "<mint>" */
function mintFromId(id: string | undefined): string {
  if (!id) return "";
  return id.startsWith(`${NETWORK}_`) ? id.slice(NETWORK.length + 1) : id;
}

function parseToken(
  relId: string | undefined,
  byId: Map<string, RawToken>,
): TokenInfo {
  const raw = relId ? byId.get(relId) : undefined;
  const address = raw?.attributes.address ?? mintFromId(relId);
  return {
    address,
    symbol: raw?.attributes.symbol ?? "?",
    name: raw?.attributes.name ?? "Unknown token",
    decimals: raw?.attributes.decimals ?? null,
    imageUrl: raw?.attributes.image_url ?? null,
    coingeckoCoinId: raw?.attributes.coingecko_coin_id ?? null,
  };
}

function parsePool(raw: RawPool, byId: Map<string, RawToken>): Pool {
  const a = raw.attributes;
  const volume = (a.volume_usd ?? {}) as Record<string, unknown>;
  const change = (a.price_change_percentage ?? {}) as Record<string, unknown>;
  const txns = (a.transactions ?? {}) as Record<
    string,
    { buys?: number; sells?: number }
  >;
  const dexId = raw.relationships?.dex?.data?.id ?? "unknown";
  const poolName = String(a.name ?? "Unknown pool");
  const baseToken = parseToken(raw.relationships?.base_token?.data?.id, byId);
  const quoteToken = parseToken(raw.relationships?.quote_token?.data?.id, byId);
  // Fallback: derive symbols from the pool name ("SOL / USDC") when the
  // response carries no `included` token objects.
  const nameParts = poolName.split("/").map((s) => s.trim());
  if (baseToken.symbol === "?" && nameParts[0]) baseToken.symbol = nameParts[0];
  if (quoteToken.symbol === "?" && nameParts[1]) quoteToken.symbol = nameParts[1];
  return {
    address: String(a.address ?? ""),
    name: poolName,
    dexId,
    dexName: dexDisplayName(dexId),
    baseToken,
    quoteToken,
    basePriceUsd: num(a.base_token_price_usd),
    quotePriceUsd: num(a.quote_token_price_usd),
    priceQuotePerBase: num(a.base_token_price_quote_token),
    reserveUsd: num(a.reserve_in_usd),
    fdvUsd: numOrNull(a.fdv_usd),
    marketCapUsd: numOrNull(a.market_cap_usd),
    volume24hUsd: num(volume.h24),
    priceChange24hPct: numOrNull(change.h24),
    txns24h: txns.h24
      ? { buys: txns.h24.buys ?? 0, sells: txns.h24.sells ?? 0 }
      : null,
    createdAt: typeof a.pool_created_at === "string" ? a.pool_created_at : null,
  };
}

function parsePoolList(json: unknown): Pool[] {
  const root = json as { data?: RawPool[]; included?: RawToken[] };
  const byId = new Map<string, RawToken>();
  for (const inc of root.included ?? []) byId.set(inc.id, inc);
  return (root.data ?? []).map((p) => parsePool(p, byId));
}

/** Human-friendly DEX names for known Solana DEX ids. */
export function dexDisplayName(dexId: string): string {
  const known: Record<string, string> = {
    raydium: "Raydium",
    "raydium-clmm": "Raydium CLMM",
    orca: "Orca",
    meteora: "Meteora",
    "meteora-dlmm": "Meteora DLMM",
    pumpfun: "Pump.fun",
    pumpswap: "PumpSwap",
    lifinity: "Lifinity",
    fluxbeam: "FluxBeam",
  };
  return known[dexId] ?? dexId;
}

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

export async function getTrendingPools(page = 1): Promise<Pool[]> {
  const json = await cgFetch(
    `/onchain/networks/${NETWORK}/trending_pools?page=${page}&include=${INCLUDE}`,
  );
  return parsePoolList(json);
}

export async function searchPools(query: string): Promise<Pool[]> {
  const json = await cgFetch(
    `/onchain/search/pools?query=${encodeURIComponent(query)}&network=${NETWORK}&include=${INCLUDE}`,
  );
  return parsePoolList(json);
}

export async function getPool(address: string): Promise<Pool> {
  const json = (await cgFetch(
    `/onchain/networks/${NETWORK}/pools/${address}?include=${INCLUDE}`,
  )) as { data?: RawPool; included?: RawToken[] };
  const byId = new Map<string, RawToken>();
  for (const inc of json.included ?? []) byId.set(inc.id, inc);
  if (!json.data) throw new CoinGeckoError(404, "Pool not found");
  return parsePool(json.data, byId);
}

export async function getPoolsByToken(tokenAddress: string): Promise<Pool[]> {
  const json = await cgFetch(
    `/onchain/networks/${NETWORK}/tokens/${tokenAddress}/pools?page=1&include=${INCLUDE}`,
  );
  return parsePoolList(json);
}

export async function getPoolOhlcv(
  address: string,
  timeframe: "minute" | "hour" | "day" = "day",
  limit = 90,
): Promise<OhlcvBar[]> {
  const json = (await cgFetch(
    `/onchain/networks/${NETWORK}/pools/${address}/ohlcv/${timeframe}?aggregate=1&limit=${limit}&currency=usd`,
  )) as {
    data?: { attributes?: { ohlcv_list?: [number, number, number, number, number, number][] } };
  };
  const list = json.data?.attributes?.ohlcv_list ?? [];
  return list
    .map(([timestamp, open, high, low, close, volumeUsd]) => ({
      timestamp,
      open,
      high,
      low,
      close,
      volumeUsd,
    }))
    .sort((a, b) => a.timestamp - b.timestamp);
}
