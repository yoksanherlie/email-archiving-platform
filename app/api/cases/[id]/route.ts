import { type NextRequest, NextResponse } from "next/server"
import { getCase, updateCaseStatus, addMessageToCase, CURRENT_OFFICER } from "@/lib/queries"

export const dynamic = "force-dynamic"

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const result = await getCase(id)
    if (!result.case) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json(result)
  } catch (error) {
    console.error("[v0] case detail error", error)
    return NextResponse.json({ error: "Failed to load case" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await request.json()
    if (body.status) await updateCaseStatus(id, body.status, CURRENT_OFFICER)
    if (body.addMessageId) await addMessageToCase(id, body.addMessageId, CURRENT_OFFICER)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[v0] case update error", error)
    return NextResponse.json({ error: "Update failed" }, { status: 500 })
  }
}
