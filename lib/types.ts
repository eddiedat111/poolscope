/**
 * Shared domain types for PoolScope.
 *
 * Price convention used across the app:
 *   P = units of quote token (Y) per 1 unit of base token (X).
 * USD values are derived with the quote token's USD price.
 */

export interface TokenInfo {
  /** Solana mint address (base58). */
  address: string;
  symbol: string;
  name: string;
  decimals: number | null;
  imageUrl: string | null;
  coingeckoCoinId: string | null;
}

export interface Pool {
  /** Pool account address (base58). */
  address: string;
  /** e.g. "SOL / USDC" */
  name: string;
  dexId: string;
  dexName: string;
  baseToken: TokenInfo;
  quoteToken: TokenInfo;
  /** Base token price in USD. */
  basePriceUsd: number;
  /** Quote token price in USD. */
  quotePriceUsd: number;
  /** P: quote units per 1 base unit. */
  priceQuotePerBase: number;
  /** Total reserves in USD (CoinGecko `reserve_in_usd`) — used as TVL. */
  reserveUsd: number;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number;
  priceChange24hPct: number | null;
  txns24h: { buys: number; sells: number } | null;
  createdAt: string | null;
}

/** One OHLCV bar. Prices in USD (base token), volume in USD. */
export interface OhlcvBar {
  /** Unix seconds. */
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volumeUsd: number;
}

/** Where the numbers on screen came from. */
export type DataSource = "live" | "sample";

export interface ApiEnvelope<T> {
  source: DataSource;
  /** True when COINGECKO_API_KEY is configured on the server. */
  hasApiKey: boolean;
  data: T;
  error?: string;
}
