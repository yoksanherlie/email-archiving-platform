"use client"

import { useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import {
  Paperclip,
  Download,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Mail,
  ArrowDownLeft,
  ArrowUpRight,
  Users,
  Loader2,
  RefreshCw,
  Archive,
} from "lucide-react"
import { fetcher, formatDate, formatDateShort, relativeTime } from "@/lib/ui"
import type { Message, Attachment, Flag } from "@/lib/types"
import { riskBand } from "@/lib/types"
import {
  RiskBadge,
  ReviewStatusBadge,
  FlagReasonBadge,
  SeverityBadge,
  RetentionBadge,
  HoldBadge,
} from "@/components/risk-badge"
import { FlagDialog } from "@/components/message/flag-dialog"
import { AddToCaseDialog } from "@/components/message/add-to-case-dialog"
import { AddToHoldDialog } from "@/components/message/add-to-hold-dialog"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"

interface DetailData {
  message: Message
  thread: Message[]
  attachments: Attachment[]
  flags: Flag[]
}

const directionMeta = {
  inbound: { icon: ArrowDownLeft, label: "Inbound" },
  outbound: { icon: ArrowUpRight, label: "Outbound" },
  internal: { icon: Users, label: "Internal" },
}

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function MessageDetail({ id }: { id: string }) {
  const { data, isLoading, mutate } = useSWR<DetailData>(`/api/messages/${id}`, fetcher)
  const [analyzing, setAnalyzing] = useState(false)

  async function runAnalysis() {
    setAnalyzing(true)
    try {
      const res = await fetch(`/api/messages/${id}/analyze`, { method: "POST" })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error ?? "Analysis failed")
      toast.success(json.flagged ? "Analysis complete — auto-flagged for review" : "AI analysis complete")
      mutate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Analysis failed")
    } finally {
      setAnalyzing(false)
    }
  }

  async function setReview(status: string) {
    try {
      const res = await fetch(`/api/messages/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewStatus: status }),
      })
      if (!res.ok) throw new Error()
      toast.success(`Marked ${status.replace("_", " ")}`)
      mutate()
    } catch {
      toast.error("Could not update review status")
    }
  }

  async function updateFlag(flagId: string, status: string) {
    try {
      const res = await fetch(`/api/flags/${flagId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) throw new Error()
      toast.success(`Flag ${status}`)
      mutate()
    } catch {
      toast.error("Could not update flag")
    }
  }

  if (isLoading || !data) {
    return (
      <div className="grid gap-6 p-4 md:p-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Skeleton className="h-96 w-full" />
        </div>
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  const { message: m, thread, attachments, flags } = data
  const band = riskBand(m.ai_risk_score)
  const Dir = directionMeta[m.direction].icon

  return (
    <div className="grid gap-6 p-4 md:p-6 lg:grid-cols-3">
      <div className="flex flex-col gap-6 lg:col-span-2">
        <Card>
          <CardHeader className="gap-3 border-b border-border">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                <Mail className="size-3" />
                Email
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                <Dir className="size-3" />
                {directionMeta[m.direction].label}
              </span>
              <ReviewStatusBadge status={m.review_status} />
              {m.on_hold && <HoldBadge />}
              <span className="ml-auto text-xs text-muted-foreground">{formatDate(m.sent_at)}</span>
            </div>
            <CardTitle className="text-balance text-xl leading-snug">{m.subject || "(no subject)"}</CardTitle>
            <div className="flex flex-col gap-1 text-sm">
              <div className="flex gap-2">
                <span className="w-12 shrink-0 text-muted-foreground">From</span>
                <span className="font-medium">
                  {m.sender_name ? `${m.sender_name} ` : ""}
                  <span className="font-normal text-muted-foreground">&lt;{m.sender}&gt;</span>
                </span>
              </div>
              <div className="flex gap-2">
                <span className="w-12 shrink-0 text-muted-foreground">To</span>
                <span className="text-pretty">{m.recipients.join(", ")}</span>
              </div>
              {m.cc?.length > 0 && (
                <div className="flex gap-2">
                  <span className="w-12 shrink-0 text-muted-foreground">Cc</span>
                  <span className="text-pretty">{m.cc.join(", ")}</span>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="whitespace-pre-wrap text-pretty text-sm leading-relaxed">{m.body_text}</div>

            {attachments.length > 0 && (
              <>
                <Separator className="my-5" />
                <p className="mb-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Paperclip className="size-3.5" />
                  {attachments.length} attachment{attachments.length > 1 ? "s" : ""}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {attachments.map((a) => (
                    <a
                      key={a.id}
                      href={`/api/file?pathname=${encodeURIComponent(a.blob_url ?? "")}`}
                      className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted"
                    >
                      <span className="flex size-9 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
                        <Paperclip className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{a.filename}</span>
                        <span className="block text-xs text-muted-foreground">{formatBytes(a.size_bytes)}</span>
                      </span>
                      <Download className="size-4 text-muted-foreground" />
                    </a>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {thread.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Thread context ({thread.length})</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {thread.map((t) => (
                <a
                  key={t.id}
                  href={`/messages/${t.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.subject || "(no subject)"}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t.sender_name || t.sender} · {relativeTime(t.sent_at)}
                    </p>
                  </div>
                  <RiskBadge score={t.ai_risk_score} showScore={false} />
                </a>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      <div className="flex flex-col gap-6">
        <Card className="overflow-hidden">
          <CardHeader className="gap-1 bg-primary/[0.04]">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Sparkles className="size-4 text-primary" />
              AI Supervision
              {m.ai_analyzed_at && (
                <span className="ml-auto rounded bg-risk-low/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-risk-low">
                  Analyzed
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 pt-5">
            {m.ai_analyzed_at ? (
              <>
                <div className="flex items-center gap-4">
                  <div className="flex flex-col">
                    <span className="text-4xl font-semibold tabular-nums tracking-tight">{m.ai_risk_score}</span>
                    <span className="text-xs text-muted-foreground">risk score / 100</span>
                  </div>
                  <RiskBadge score={m.ai_risk_score} showScore={false} className="text-sm" />
                </div>
                {m.ai_risk_labels?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {m.ai_risk_labels.map((l) => (
                      <FlagReasonBadge key={l} reason={l} />
                    ))}
                  </div>
                )}
                {m.ai_rationale && (
                  <p className="rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
                    {m.ai_rationale}
                  </p>
                )}
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {m.ai_model} · {relativeTime(m.ai_analyzed_at)}
                  </p>
                  <Button size="xs" variant="ghost" onClick={runAnalysis} disabled={analyzing}>
                    {analyzing ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
                    Re-run
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-start gap-3">
                <p className="text-sm text-muted-foreground">
                  This communication has not been scored yet. Run AI supervision to assess it for market abuse,
                  collusion, off-channel, and other conduct risk.
                </p>
                <Button className="w-full" onClick={runAnalysis} disabled={analyzing}>
                  {analyzing ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                  {analyzing ? "Analyzing…" : "Run AI analysis"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Review actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button variant="outline" className="w-full justify-start" onClick={() => setReview("in_review")}>
              <Eye className="size-4" />
              Mark in review
            </Button>
            <Button variant="outline" className="w-full justify-start" onClick={() => setReview("cleared")}>
              <CheckCircle2 className="size-4 text-risk-low" />
              Clear — no concern
            </Button>
            <Button variant="outline" className="w-full justify-start" onClick={() => setReview("escalated")}>
              <AlertTriangle className="size-4 text-risk-critical" />
              Escalate
            </Button>
            <Separator className="my-1" />
            <FlagDialog messageId={m.id} oncreated={mutate} />
            <AddToCaseDialog messageId={m.id} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Archive className="size-4" />
              Retention & WORM
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Status</span>
              <RetentionBadge status={m.retention_status} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Retention due</span>
              <span className="tabular-nums">{formatDateShort(m.retention_due_at)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Legal hold</span>
              {m.on_hold ? <HoldBadge /> : <span className="text-muted-foreground">None</span>}
            </div>
            {m.content_hash && (
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Content hash (SHA-256)</span>
                <span className="break-all font-mono text-[11px] text-muted-foreground">{m.content_hash}</span>
              </div>
            )}
            <Separator className="my-1" />
            <AddToHoldDialog messageId={m.id} onChanged={mutate} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <ShieldCheck className="size-4" />
              Flags ({flags.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {flags.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">No flags raised on this communication.</p>
            ) : (
              flags.map((f) => (
                <div key={f.id} className="flex flex-col gap-2 rounded-lg border border-border p-3">
                  <div className="flex items-center gap-2">
                    <FlagReasonBadge reason={f.reason} />
                    <SeverityBadge severity={f.severity} />
                    <span className="ml-auto text-xs text-muted-foreground capitalize">{f.status}</span>
                  </div>
                  {f.note && <p className="text-xs text-muted-foreground">{f.note}</p>}
                  <p className="text-[11px] text-muted-foreground">
                    {f.flagged_by} · {relativeTime(f.created_at)}
                  </p>
                  {f.status === "open" && (
                    <div className="flex gap-2">
                      <Button size="xs" variant="outline" onClick={() => updateFlag(f.id, "resolved")}>
                        Resolve
                      </Button>
                      <Button size="xs" variant="ghost" onClick={() => updateFlag(f.id, "dismissed")}>
                        Dismiss
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
