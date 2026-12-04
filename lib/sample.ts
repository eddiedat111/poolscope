/**
 * SAMPLE DATA — clearly labeled fixtures used ONLY when no
 * COINGECKO_API_KEY is configured, so the app boots and the UI can be
 * explored offline. Every screen that renders this data shows a
 * "SAMPLE DATA" banner. Numbers here are illustrative, not market data.
 *
 * Token mint addresses for SOL/USDC are the real, well-known mints so the
 * Solana risk panel can still demonstrate live RPC reads in sample mode.
 */

import type { OhlcvBar, Pool } from "./types";

const SOL_MINT = "So11111111111111111111111111111111111111112";
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const USDT_MINT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";

export const SAMPLE_POOLS: Pool[] = [
  {
    address: "Samp1ePoo1Address1111111111111111111111111",
    name: "SOL / USDC",
    dexId: "raydium-clmm",
    dexName: "Raydium CLMM",
    baseToken: {
      address: SOL_MINT,
      symbol: "SOL",
      name: "Solana",
      decimals: 9,
      imageUrl: null,
      coingeckoCoinId: "solana",
    },
    quoteToken: {
      address: USDC_MINT,
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
      imageUrl: null,
      coingeckoCoinId: "usd-coin",
    },
    basePriceUsd: 150,
    quotePriceUsd: 1,
    priceQuotePerBase: 150,
    reserveUsd: 25_000_000,
    fdvUsd: 75_000_000_000,
    marketCapUsd: 70_000_000_000,
    volume24hUsd: 8_000_000,
    priceChange24hPct: 2.5,
    txns24h: { buys: 4200, sells: 3900 },
    createdAt: "2024-01-01T00:00:00Z",
  },
  {
    address: "Samp1ePoo1Address2222222222222222222222222",
    name: "SOL / USDC",
    dexId: "orca",
    dexName: "Orca",
    baseToken: {
      address: SOL_MINT,
      symbol: "SOL",
      name: "Solana",
      decimals: 9,
      imageUrl: null,
      coingeckoCoinId: "solana",
    },
    quoteToken: {
      address: USDC_MINT,
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
      imageUrl: null,
      coingeckoCoinId: "usd-coin",
    },
    basePriceUsd: 150,
    quotePriceUsd: 1,
    priceQuotePerBase: 150,
    reserveUsd: 12_000_000,
    fdvUsd: 75_000_000_000,
    marketCapUsd: 70_000_000_000,
    volume24hUsd: 5_500_000,
    priceChange24hPct: 2.5,
    txns24h: { buys: 3100, sells: 2900 },
    createdAt: "2024-02-01T00:00:00Z",
  },
  {
    address: "Samp1ePoo1Address3333333333333333333333333",
    name: "SOL / USDT",
    dexId: "meteora-dlmm",
    dexName: "Meteora DLMM",
    baseToken: {
      address: SOL_MINT,
      symbol: "SOL",
      name: "Solana",
      decimals: 9,
      imageUrl: null,
      coingeckoCoinId: "solana",
    },
    quoteToken: {
      address: USDT_MINT,
      symbol: "USDT",
      name: "Tether",
      decimals: 6,
      imageUrl: null,
      coingeckoCoinId: "tether",
    },
    basePriceUsd: 150,
    quotePriceUsd: 1,
    priceQuotePerBase: 150,
    reserveUsd: 6_000_000,
    fdvUsd: 75_000_000_000,
    marketCapUsd: 70_000_000_000,
    volume24hUsd: 3_200_000,
    priceChange24hPct: 2.4,
    txns24h: { buys: 1800, sells: 1700 },
    createdAt: "2024-03-01T00:00:00Z",
  },
  {
    address: "Samp1ePoo1Address4444444444444444444444444",
    name: "USDC / USDT",
    dexId: "raydium",
    dexName: "Raydium",
    baseToken: {
      address: USDC_MINT,
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
      imageUrl: null,
      coingeckoCoinId: "usd-coin",
    },
    quoteToken: {
      address: USDT_MINT,
      symbol: "USDT",
      name: "Tether",
      decimals: 6,
      imageUrl: null,
      coingeckoCoinId: "tether",
    },
    basePriceUsd: 1,
    quotePriceUsd: 1,
    priceQuotePerBase: 1,
    reserveUsd: 9_000_000,
    fdvUsd: null,
    marketCapUsd: null,
    volume24hUsd: 1_100_000,
    priceChange24hPct: 0.01,
    txns24h: { buys: 900, sells: 850 },
    createdAt: "2024-04-01T00:00:00Z",
  },
];

/** Deterministic PRNG (mulberry32) so sample charts are stable. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate `days` of sample daily OHLCV bars ending today. */
export function sampleOhlcv(pool: Pool, days = 90): OhlcvBar[] {
  const rand = mulberry32(pool.address.length * 7919 + days);
  const bars: OhlcvBar[] = [];
  const today = Math.floor(Date.now() / 1000);
  let price = pool.basePriceUsd * 0.85;
  for (let i = days - 1; i >= 0; i--) {
    const drift = (rand() - 0.47) * 0.06; // slight upward drift
    const open = price;
    const close = open * (1 + drift);
    const high = Math.max(open, close) * (1 + rand() * 0.02);
    const low = Math.min(open, close) * (1 - rand() * 0.02);
    const volumeUsd = pool.volume24hUsd * (0.6 + rand() * 0.9);
    bars.push({
      timestamp: today - i * 86_400,
      open,
      high,
      low,
      close,
      volumeUsd,
    });
    price = close;
  }
  return bars;
}

export function samplePoolByAddress(address: string): Pool | undefined {
  return SAMPLE_POOLS.find((p) => p.address === address);
}

export function samplePoolsByToken(tokenAddress: string): Pool[] {
  return SAMPLE_POOLS.filter(
    (p) =>
      p.baseToken.address === tokenAddress ||
      p.quoteToken.address === tokenAddress,
  );
}

export function sampleSearch(query: string): Pool[] {
  const q = query.toLowerCase();
  return SAMPLE_POOLS.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.baseToken.symbol.toLowerCase().includes(q) ||
      p.quoteToken.symbol.toLowerCase().includes(q) ||
      p.address.toLowerCase().includes(q),
  );
}
