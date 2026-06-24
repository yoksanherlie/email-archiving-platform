import { NextResponse } from "next/server"
import { getRetentionOverview, markExpiredMessages, CURRENT_OFFICER } from "@/lib/queries"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function GET() {
  try {
    const overview = await getRetentionOverview()
    return NextResponse.json(overview)
  } catch (error) {
    console.error("[v0] retention overview error", error)
    return NextResponse.json({ error: "Failed to load retention overview" }, { status: 500 })
  }
}

// Run the retention check: mark due, non-held messages as retention-expired.
// POC = mark only (no physical deletion). Mirrors the supervision scan button.
export async function POST() {
  try {
    const result = await markExpiredMessages(CURRENT_OFFICER)
    return NextResponse.json(result)
  } catch (error) {
    console.error("[v0] retention mark-expired error", error)
    return NextResponse.json({ error: "Retention check failed" }, { status: 500 })
  }
}
