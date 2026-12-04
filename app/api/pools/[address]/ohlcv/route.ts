import { NextRequest, NextResponse } from "next/server";
import { getPoolOhlcv, hasApiKey } from "@/lib/coingecko";
import { sampleOhlcv, samplePoolByAddress } from "@/lib/sample";
import { ok, fail, isSolanaAddress } from "@/lib/api-helpers";
import type { OhlcvBar } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ address: string }> },
) {
  const { address } = await params;
  const days = Math.min(
    365,
    Math.max(7, Number(req.nextUrl.searchParams.get("days") ?? "90") || 90),
  );
  if (!isSolanaAddress(address)) {
    return NextResponse.json(
      { source: "live", hasApiKey: hasApiKey(), data: [], error: "Invalid Solana address" },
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
          data: [],
          error: "Pool not in sample set. Set COINGECKO_API_KEY for live data.",
        },
        { status: 404 },
      );
    }
    return ok<OhlcvBar[]>(sampleOhlcv(pool, days), "sample");
  }
  try {
    // Daily bars; fetch a little extra so the window is fully covered.
    const bars = await getPoolOhlcv(address, "day", days);
    return ok<OhlcvBar[]>(bars, "live");
  } catch (err) {
    return fail<OhlcvBar[]>(err, []);
  }
}
