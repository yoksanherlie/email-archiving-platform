import { NextResponse } from "next/server"
import { getDashboardStats } from "@/lib/queries"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const stats = await getDashboardStats()
    return NextResponse.json(stats)
  } catch (error) {
    console.error("[v0] dashboard error", error)
    return NextResponse.json({ error: "Failed to load dashboard" }, { status: 500 })
  }
}
