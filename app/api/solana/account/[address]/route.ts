import { NextRequest, NextResponse } from "next/server";
import { getAccountInfo } from "@/lib/solana";
import { hasApiKey } from "@/lib/coingecko";
import { isSolanaAddress } from "@/lib/api-helpers";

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
  try {
    const account = await getAccountInfo(address);
    return NextResponse.json({ source: "live", hasApiKey: hasApiKey(), data: account });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Solana RPC error";
    return NextResponse.json(
      { source: "live", hasApiKey: hasApiKey(), data: null, error: message },
      { status: 502 },
    );
  }
}
