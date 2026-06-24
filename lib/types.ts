export type Channel = "email" | "chat" | "sms" | "voice"
export type Direction = "inbound" | "outbound" | "internal"
export type ReviewStatus = "unreviewed" | "in_review" | "cleared" | "escalated"
export type Severity = "low" | "medium" | "high" | "critical"
export type FlagReason =
  | "market_abuse"
  | "insider_dealing"
  | "collusion"
  | "mis_selling"
  | "undisclosed_comms"
  | "off_channel"
  | "sentiment"
  | "other"
export type FlagStatus = "open" | "resolved" | "dismissed"
export type CaseStatus = "open" | "investigating" | "escalated" | "closed"
export type RetentionStatus = "active" | "expired" | "destroyed"
export type LegalHoldStatus = "active" | "released"

export interface Message {
  id: string
  thread_id: string
  channel: Channel
  direction: Direction
  subject: string | null
  sender: string
  sender_name: string | null
  recipients: string[]
  cc: string[]
  sent_at: string
  body_text: string
  body_preview: string
  language: string
  has_attachments: boolean
  blob_url: string | null
  blob_pathname: string | null
  review_status: ReviewStatus
  ai_risk_score: number
  ai_risk_labels: string[]
  ai_rationale: string | null
  ai_analyzed_at: string | null
  ai_model: string | null
  created_at: string
  // WORM / retention
  content_hash: string | null
  retention_due_at: string | null
  retention_status: RetentionStatus
  disposed_at: string | null
  // joined / computed
  flag_count?: number
  attachment_count?: number
  on_hold?: boolean
  // ts_headline highlight markup (only present on text-search results)
  subject_hl?: string
  snippet?: string
}

export interface Attachment {
  id: string
  message_id: string
  filename: string
  content_type: string
  size_bytes: number
  blob_url: string | null
  created_at: string
}

export interface Flag {
  id: string
  message_id: string
  reason: FlagReason
  severity: Severity
  note: string | null
  flagged_by: string
  status: FlagStatus
  created_at: string
  resolved_at: string | null
}

export interface Case {
  id: string
  reference: string
  title: string
  description: string | null
  status: CaseStatus
  priority: Severity
  assignee: string | null
  created_by: string
  created_at: string
  updated_at: string
  message_count?: number
}

export interface AuditEntry {
  id: number
  actor: string
  action: string
  entity_type: string
  entity_id: string | null
  detail: string | null
  created_at: string
  // WORM hash chain (tamper-evidence)
  prev_hash?: string | null
  row_hash?: string | null
}

export interface RetentionPolicy {
  id: string
  channel: Channel | null
  retention_months: number
  description: string | null
  created_at: string
}

export interface LegalHold {
  id: string
  reference: string
  name: string
  description: string | null
  status: LegalHoldStatus
  created_by: string
  created_at: string
  released_at: string | null
  released_by: string | null
  message_count?: number
}

export interface LegalHoldMessage {
  hold_id: string
  message_id: string
  added_by: string
  added_at: string
}

export const FLAG_REASON_LABELS: Record<FlagReason, string> = {
  market_abuse: "Market Abuse",
  insider_dealing: "Insider Dealing",
  collusion: "Collusion",
  mis_selling: "Mis-selling",
  undisclosed_comms: "Undisclosed Comms",
  off_channel: "Off-channel",
  sentiment: "Adverse Sentiment",
  other: "Other",
}

export const RETENTION_STATUS_LABELS: Record<RetentionStatus, string> = {
  active: "Active",
  expired: "Retention Expired",
  destroyed: "Destroyed",
}

export function riskBand(score: number): { label: string; tone: "low" | "medium" | "high" | "critical" } {
  if (score >= 80) return { label: "Critical", tone: "critical" }
  if (score >= 60) return { label: "High", tone: "high" }
  if (score >= 35) return { label: "Medium", tone: "medium" }
  return { label: "Low", tone: "low" }
}
