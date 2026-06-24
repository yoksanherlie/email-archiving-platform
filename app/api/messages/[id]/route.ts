import { type NextRequest, NextResponse } from "next/server"
import { getMessage, getThread, getAttachments, getFlagsForMessage, setReviewStatus, CURRENT_OFFICER } from "@/lib/queries"

export const dynamic = "force-dynamic"

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const message = await getMessage(id)
    if (!message) return NextResponse.json({ error: "Not found" }, { status: 404 })
    const [thread, attachments, flags] = await Promise.all([
      getThread(message.thread_id, id),
      getAttachments(id),
      getFlagsForMessage(id),
    ])
    return NextResponse.json({ message, thread, attachments, flags })
  } catch (error) {
    console.error("[v0] message detail error", error)
    return NextResponse.json({ error: "Failed to load message" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await request.json()
    if (body.reviewStatus) {
      await setReviewStatus(id, body.reviewStatus, CURRENT_OFFICER)
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[v0] message update error", error)
    return NextResponse.json({ error: "Update failed" }, { status: 500 })
  }
}
