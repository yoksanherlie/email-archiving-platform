import { type NextRequest, NextResponse } from "next/server"
import { getLegalHold, releaseLegalHold, addMessageToHold, removeMessageFromHold, CURRENT_OFFICER } from "@/lib/queries"

export const dynamic = "force-dynamic"

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const result = await getLegalHold(id)
    if (!result.hold) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json(result)
  } catch (error) {
    console.error("[v0] legal hold detail error", error)
    return NextResponse.json({ error: "Failed to load legal hold" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await request.json()
    if (body.action === "release") await releaseLegalHold(id, CURRENT_OFFICER)
    if (body.addMessageId) await addMessageToHold(id, body.addMessageId, CURRENT_OFFICER)
    if (body.removeMessageId) await removeMessageFromHold(id, body.removeMessageId, CURRENT_OFFICER)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[v0] legal hold update error", error)
    return NextResponse.json({ error: "Update failed" }, { status: 500 })
  }
}
