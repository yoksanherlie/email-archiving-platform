import { NextResponse } from "next/server"
import { getMessage, applyAiAnalysis } from "@/lib/queries"
import { analyzeMessage, SUPERVISION_MODEL } from "@/lib/supervision"

export const maxDuration = 60

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const message = await getMessage(id)
  if (!message) {
    return NextResponse.json({ error: "Message not found" }, { status: 404 })
  }

  try {
    const result = await analyzeMessage(message)
    const { flagged } = await applyAiAnalysis(id, result, SUPERVISION_MODEL)
    return NextResponse.json({ result, flagged, model: SUPERVISION_MODEL })
  } catch (err) {
    console.error("[v0] AI analysis failed:", err)
    const detail = String(err)
    const message = detail.includes("credit card")
      ? "AI Gateway requires a payment method on file. Add one in your Vercel account to enable AI supervision."
      : "Analysis failed. Check the AI Gateway configuration."
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
