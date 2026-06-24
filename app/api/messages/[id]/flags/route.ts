import { type NextRequest, NextResponse } from "next/server"
import { createFlag, CURRENT_OFFICER } from "@/lib/queries"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await request.json()
    if (!body.reason || !body.severity) {
      return NextResponse.json({ error: "reason and severity required" }, { status: 400 })
    }
    const flag = await createFlag({
      messageId: id,
      reason: body.reason,
      severity: body.severity,
      note: body.note ?? null,
      flaggedBy: CURRENT_OFFICER,
    })
    return NextResponse.json({ flag })
  } catch (error) {
    console.error("[v0] create flag error", error)
    return NextResponse.json({ error: "Failed to create flag" }, { status: 500 })
  }
}
