import { type NextRequest, NextResponse } from "next/server"
import { searchMessages } from "@/lib/queries"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  try {
    const result = await searchMessages({
      q: sp.get("q") ?? undefined,
      reviewStatus: sp.get("reviewStatus") ?? undefined,
      direction: sp.get("direction") ?? undefined,
      minRisk: sp.get("minRisk") ? Number(sp.get("minRisk")) : undefined,
      flaggedOnly: sp.get("flaggedOnly") === "true",
      participant: sp.get("participant") ?? undefined,
      from: sp.get("from") ?? undefined,
      to: sp.get("to") ?? undefined,
      sort: (sp.get("sort") as "recent" | "risk") ?? "recent",
      limit: sp.get("limit") ? Number(sp.get("limit")) : undefined,
      offset: sp.get("offset") ? Number(sp.get("offset")) : undefined,
    })
    return NextResponse.json(result)
  } catch (error) {
    console.error("[v0] search error", error)
    return NextResponse.json({ error: "Search failed" }, { status: 500 })
  }
}
