import { type NextRequest, NextResponse } from "next/server"
import { updateFlagStatus, CURRENT_OFFICER } from "@/lib/queries"

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await request.json()
    if (!body.status) return NextResponse.json({ error: "status required" }, { status: 400 })
    await updateFlagStatus(id, body.status, CURRENT_OFFICER)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[v0] flag update error", error)
    return NextResponse.json({ error: "Update failed" }, { status: 500 })
  }
}
