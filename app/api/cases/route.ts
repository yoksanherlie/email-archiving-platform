import { type NextRequest, NextResponse } from "next/server"
import { listCases, createCase, CURRENT_OFFICER } from "@/lib/queries"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const cases = await listCases()
    return NextResponse.json({ cases })
  } catch (error) {
    console.error("[v0] list cases error", error)
    return NextResponse.json({ error: "Failed to load cases" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    if (!body.title) return NextResponse.json({ error: "title required" }, { status: 400 })
    const created = await createCase({
      title: body.title,
      description: body.description ?? null,
      priority: body.priority ?? "medium",
      createdBy: CURRENT_OFFICER,
      messageIds: body.messageIds ?? [],
    })
    return NextResponse.json({ case: created })
  } catch (error) {
    console.error("[v0] create case error", error)
    return NextResponse.json({ error: "Failed to create case" }, { status: 500 })
  }
}
