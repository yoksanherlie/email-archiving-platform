import { type NextRequest, NextResponse } from "next/server"
import { listLegalHolds, createLegalHold, CURRENT_OFFICER } from "@/lib/queries"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const holds = await listLegalHolds()
    return NextResponse.json({ holds })
  } catch (error) {
    console.error("[v0] list legal holds error", error)
    return NextResponse.json({ error: "Failed to load legal holds" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    if (!body.name) return NextResponse.json({ error: "name required" }, { status: 400 })
    const created = await createLegalHold({
      name: body.name,
      description: body.description ?? null,
      createdBy: CURRENT_OFFICER,
      messageIds: body.messageIds ?? [],
    })
    return NextResponse.json({ hold: created })
  } catch (error) {
    console.error("[v0] create legal hold error", error)
    return NextResponse.json({ error: "Failed to create legal hold" }, { status: 500 })
  }
}
