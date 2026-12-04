import { NextRequest } from "next/server";
import { searchPools, hasApiKey } from "@/lib/coingecko";
import { sampleSearch } from "@/lib/sample";
import { ok, fail } from "@/lib/api-helpers";
import type { Pool } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (!q) return ok<Pool[]>([], hasApiKey() ? "live" : "sample");
  if (!hasApiKey()) return ok<Pool[]>(sampleSearch(q), "sample");
  try {
    const pools = await searchPools(q);
    return ok<Pool[]>(pools, "live");
  } catch (err) {
    return fail<Pool[]>(err, []);
  }
}
