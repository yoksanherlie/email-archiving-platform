import { NextResponse } from "next/server"
import { listAudit } from "@/lib/queries"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const entries = await listAudit(150)
    return NextResponse.json({ entries })
  } catch (error) {
    console.error("[v0] audit error", error)
    return NextResponse.json({ error: "Failed to load audit log" }, { status: 500 })
  }
}
