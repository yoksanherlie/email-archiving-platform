import { NextResponse } from "next/server"
import { listUnanalyzedMessages, countUnanalyzed, applyAiAnalysis } from "@/lib/queries"
import { analyzeMessage, SUPERVISION_MODEL } from "@/lib/supervision"

export const maxDuration = 300

// How many messages to process per scan request, keeping each call bounded.
const BATCH_SIZE = 8

export async function GET() {
  const pending = await countUnanalyzed()
  return NextResponse.json({ pending })
}

export async function POST() {
  const pending = await listUnanalyzedMessages(BATCH_SIZE)
  if (pending.length === 0) {
    return NextResponse.json({ analyzed: 0, flagged: 0, remaining: 0 })
  }

  let analyzed = 0
  let flagged = 0
  for (const message of pending) {
    try {
      const result = await analyzeMessage(message)
      const outcome = await applyAiAnalysis(message.id, result, SUPERVISION_MODEL)
      analyzed++
      if (outcome.flagged) flagged++
    } catch (err) {
      console.error("[v0] Scan failed for message", message.id, err)
      // If the gateway is unconfigured/unbilled, every message will fail —
      // stop early and surface a clear, actionable error instead of "0 analyzed".
      if (analyzed === 0 && String(err).includes("credit card")) {
        return NextResponse.json(
          {
            error:
              "AI Gateway requires a payment method on file. Add one in your Vercel account to enable AI supervision.",
          },
          { status: 502 },
        )
      }
    }
  }

  const remaining = await countUnanalyzed()
  return NextResponse.json({ analyzed, flagged, remaining })
}
