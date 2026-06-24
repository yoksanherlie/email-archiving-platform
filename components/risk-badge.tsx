import { cn } from "@/lib/utils"
import { Lock } from "lucide-react"
import { riskBand, FLAG_REASON_LABELS, RETENTION_STATUS_LABELS, type FlagReason, type RetentionStatus } from "@/lib/types"
import { REVIEW_STATUS_LABELS, CASE_STATUS_LABELS } from "@/lib/ui"

const toneClasses: Record<string, string> = {
  low: "bg-risk-low/15 text-risk-low border-risk-low/30",
  medium: "bg-risk-medium/20 text-risk-medium-foreground border-risk-medium/40",
  high: "bg-risk-high/15 text-risk-high border-risk-high/30",
  critical: "bg-risk-critical/15 text-risk-critical border-risk-critical/30",
}

export function RiskBadge({ score, showScore = true, className }: { score: number; showScore?: boolean; className?: string }) {
  const band = riskBand(score)
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums",
        toneClasses[band.tone],
        className,
      )}
    >
      <span
        className={cn("size-1.5 rounded-full", {
          "bg-risk-low": band.tone === "low",
          "bg-risk-medium": band.tone === "medium",
          "bg-risk-high": band.tone === "high",
          "bg-risk-critical": band.tone === "critical",
        })}
        aria-hidden
      />
      {band.label}
      {showScore && <span className="opacity-70">{score}</span>}
    </span>
  )
}

const reviewToneClasses: Record<string, string> = {
  unreviewed: "bg-muted text-muted-foreground border-border",
  in_review: "bg-primary/10 text-primary border-primary/25",
  cleared: "bg-risk-low/15 text-risk-low border-risk-low/30",
  escalated: "bg-risk-critical/15 text-risk-critical border-risk-critical/30",
}

export function ReviewStatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
        reviewToneClasses[status] ?? reviewToneClasses.unreviewed,
        className,
      )}
    >
      {REVIEW_STATUS_LABELS[status] ?? status}
    </span>
  )
}

const caseToneClasses: Record<string, string> = {
  open: "bg-primary/10 text-primary border-primary/25",
  investigating: "bg-risk-medium/20 text-risk-medium-foreground border-risk-medium/40",
  escalated: "bg-risk-critical/15 text-risk-critical border-risk-critical/30",
  closed: "bg-muted text-muted-foreground border-border",
}

export function CaseStatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
        caseToneClasses[status] ?? caseToneClasses.open,
        className,
      )}
    >
      {CASE_STATUS_LABELS[status] ?? status}
    </span>
  )
}

export function FlagReasonBadge({ reason, className }: { reason: FlagReason | string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground",
        className,
      )}
    >
      {FLAG_REASON_LABELS[reason as FlagReason] ?? reason}
    </span>
  )
}

const severityClasses: Record<string, string> = {
  low: "bg-risk-low/15 text-risk-low border-risk-low/30",
  medium: "bg-risk-medium/20 text-risk-medium-foreground border-risk-medium/40",
  high: "bg-risk-high/15 text-risk-high border-risk-high/30",
  critical: "bg-risk-critical/15 text-risk-critical border-risk-critical/30",
}

export function SeverityBadge({ severity, className }: { severity: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize",
        severityClasses[severity] ?? severityClasses.low,
        className,
      )}
    >
      {severity}
    </span>
  )
}

const priorityClasses: Record<string, string> = {
  low: "bg-muted text-muted-foreground border-border",
  medium: "bg-primary/10 text-primary border-primary/25",
  high: "bg-risk-high/15 text-risk-high border-risk-high/30",
  urgent: "bg-risk-critical/15 text-risk-critical border-risk-critical/30",
}

const retentionToneClasses: Record<RetentionStatus, string> = {
  active: "bg-risk-low/15 text-risk-low border-risk-low/30",
  expired: "bg-risk-medium/20 text-risk-medium-foreground border-risk-medium/40",
  destroyed: "bg-muted text-muted-foreground border-border",
}

export function RetentionBadge({ status, className }: { status: RetentionStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
        retentionToneClasses[status] ?? retentionToneClasses.active,
        className,
      )}
    >
      {RETENTION_STATUS_LABELS[status] ?? status}
    </span>
  )
}

export function HoldBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-risk-high/30 bg-risk-high/15 px-2 py-0.5 text-xs font-medium text-risk-high",
        className,
      )}
    >
      <Lock className="size-3" />
      Legal hold
    </span>
  )
}

export function PriorityBadge({ priority, className }: { priority: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize",
        priorityClasses[priority] ?? priorityClasses.low,
        className,
      )}
    >
      {priority}
    </span>
  )
}
