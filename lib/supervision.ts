import "server-only"
import { generateText, Output } from "ai"
import { z } from "zod"
import type { Message } from "./types"

// Model used for surveillance scoring. Zero-config via the Vercel AI Gateway.
export const SUPERVISION_MODEL = "openai/gpt-5-mini"

// The risk categories align 1:1 with the manual flag reasons so AI labels and
// officer-raised flags share the same taxonomy.
const RISK_LABELS = [
  "market_abuse",
  "insider_dealing",
  "collusion",
  "mis_selling",
  "undisclosed_comms",
  "off_channel",
  "sentiment",
  "other",
] as const

const SEVERITY = ["low", "medium", "high", "critical"] as const

export const supervisionSchema = z.object({
  risk_score: z
    .number()
    .min(0)
    .max(100)
    .describe("Overall conduct-risk score from 0 (benign) to 100 (severe, near-certain violation)."),
  risk_labels: z
    .array(z.enum(RISK_LABELS))
    .describe("Risk categories detected in the message. Empty array if none apply."),
  rationale: z
    .string()
    .describe("A concise 1-3 sentence supervisory rationale citing the specific language or behaviour observed."),
  recommend_flag: z.boolean().describe("Whether a compliance officer should review and formally flag this message."),
  flag_reason: z
    .enum(RISK_LABELS)
    .nullable()
    .describe("If recommending a flag, the single most relevant category; otherwise null."),
  flag_severity: z
    .enum(SEVERITY)
    .nullable()
    .describe("If recommending a flag, the suggested severity; otherwise null."),
})

export type SupervisionResult = z.infer<typeof supervisionSchema>

const SYSTEM_PROMPT = `You are an automated communications-surveillance analyst for an EU/UK regulated financial institution. You assess archived communications for conduct risk under MAR (Market Abuse Regulation), MiFID II, and FCA SYSC 10A.

Score each message for the likelihood it evidences misconduct. Consider:
- market_abuse / insider_dealing: trading on or sharing material non-public information, front-running, signalling intent before client orders.
- collusion: coordinating prices, quotes, bids, or positions with other firms or desks; benchmark manipulation.
- mis_selling: misrepresenting products, suitability, risks, or returns to clients.
- undisclosed_comms / off_channel: attempts to move conversations to personal devices, WhatsApp, Signal, personal email, or to avoid recording/monitoring ("call my cell", "delete this", "let's take this offline").
- sentiment: threatening, harassing, or seriously inappropriate conduct.

Be calibrated and evidence-based. Routine business chatter, scheduling, and ordinary client service should score low (0-20). Only assign high scores (60+) when the language genuinely indicates the behaviour. Never invent facts not present in the message. Keep the rationale specific and professional.`

function buildPrompt(m: Pick<Message, "subject" | "sender" | "sender_name" | "recipients" | "direction" | "body_text">) {
  return [
    `Direction: ${m.direction}`,
    `From: ${m.sender_name ? `${m.sender_name} <${m.sender}>` : m.sender}`,
    `To: ${m.recipients.join(", ")}`,
    `Subject: ${m.subject ?? "(no subject)"}`,
    "",
    "Message body:",
    m.body_text.slice(0, 6000),
  ].join("\n")
}

export async function analyzeMessage(
  m: Pick<Message, "subject" | "sender" | "sender_name" | "recipients" | "direction" | "body_text">,
): Promise<SupervisionResult> {
  const { experimental_output } = await generateText({
    model: SUPERVISION_MODEL,
    system: SYSTEM_PROMPT,
    prompt: buildPrompt(m),
    experimental_output: Output.object({ schema: supervisionSchema }),
  })
  return experimental_output
}
