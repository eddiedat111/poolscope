import { NextRequest, NextResponse } from "next/server";
import { getPool, hasApiKey } from "@/lib/coingecko";
import { samplePoolByAddress } from "@/lib/sample";
import { ok, fail, isSolanaAddress } from "@/lib/api-helpers";
import type { Pool } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ address: string }> },
) {
  const { address } = await params;
  if (!isSolanaAddress(address)) {
    return NextResponse.json(
      { source: "live", hasApiKey: hasApiKey(), data: null, error: "Invalid Solana address" },
      { status: 400 },
    );
  }
  if (!hasApiKey()) {
    const pool = samplePoolByAddress(address);
    if (!pool) {
      return NextResponse.json(
        {
          source: "sample",
          hasApiKey: false,
          data: null,
          error: "Pool not in sample set. Set COINGECKO_API_KEY for live data.",
        },
        { status: 404 },
      );
    }
    return ok<Pool>(pool, "sample");
  }
  try {
    const pool = await getPool(address);
    return ok<Pool>(pool, "live");
  } catch (err) {
    return fail<Pool | null>(err, null);
  }
}
