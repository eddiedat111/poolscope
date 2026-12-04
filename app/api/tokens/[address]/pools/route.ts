import { NextRequest, NextResponse } from "next/server";
import { getPoolsByToken, hasApiKey } from "@/lib/coingecko";
import { samplePoolsByToken } from "@/lib/sample";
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
      { source: "live", hasApiKey: hasApiKey(), data: [], error: "Invalid Solana address" },
      { status: 400 },
    );
  }
  if (!hasApiKey()) return ok<Pool[]>(samplePoolsByToken(address), "sample");
  try {
    const pools = await getPoolsByToken(address);
    return ok<Pool[]>(pools, "live");
  } catch (err) {
    return fail<Pool[]>(err, []);
  }
}
