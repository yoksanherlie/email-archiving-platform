"use client"

import useSWR from "swr"
import Link from "next/link"
import { toast } from "sonner"
import { Lock, Unlock, X, Mail } from "lucide-react"
import { fetcher, formatDate, relativeTime } from "@/lib/ui"
import type { LegalHold, Message } from "@/lib/types"
import { RiskBadge } from "@/components/risk-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

interface HoldData {
  hold: LegalHold
  messages: Message[]
}

export function LegalHoldDetail({ id }: { id: string }) {
  const { data, isLoading, mutate } = useSWR<HoldData>(`/api/legal-holds/${id}`, fetcher)

  async function release() {
    try {
      const res = await fetch(`/api/legal-holds/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "release" }),
      })
      if (!res.ok) throw new Error()
      toast.success("Legal hold released")
      mutate()
    } catch {
      toast.error("Could not release the hold")
    }
  }

  async function removeMessage(messageId: string) {
    try {
      const res = await fetch(`/api/legal-holds/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ removeMessageId: messageId }),
      })
      if (!res.ok) throw new Error()
      toast.success("Message removed from hold")
      mutate()
    } catch {
      toast.error("Could not remove the message")
    }
  }

  if (isLoading || !data) {
    return <Skeleton className="h-72 w-full" />
  }

  const { hold, messages } = data
  const active = hold.status === "active"

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader className="gap-3 border-b border-border">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">{hold.reference}</span>
            <span
              className={
                active
                  ? "inline-flex items-center gap-1 rounded-md border border-risk-high/30 bg-risk-high/15 px-2 py-0.5 text-xs font-medium text-risk-high"
                  : "inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
              }
            >
              {active ? <Lock className="size-3" /> : null}
              {active ? "Active" : "Released"}
            </span>
            {active && (
              <Button size="sm" variant="outline" className="ml-auto" onClick={release}>
                <Unlock className="size-4" />
                Release hold
              </Button>
            )}
          </div>
          <CardTitle className="text-balance text-xl leading-snug">{hold.name}</CardTitle>
          {hold.description && <p className="text-sm text-muted-foreground">{hold.description}</p>}
          <p className="text-xs text-muted-foreground">
            Opened {formatDate(hold.created_at)} by {hold.created_by}
            {hold.released_at ? ` · released ${formatDate(hold.released_at)} by ${hold.released_by}` : ""}
          </p>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Mail className="size-4" />
            Held communications ({messages.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {messages.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              No communications under this hold yet. Add messages from their detail view.
            </p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
              >
                <Link href={`/messages/${m.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{m.subject || "(no subject)"}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {m.sender_name || m.sender} · {relativeTime(m.sent_at)}
                  </p>
                </Link>
                <RiskBadge score={m.ai_risk_score} showScore={false} />
                {active && (
                  <Button size="xs" variant="ghost" onClick={() => removeMessage(m.id)} title="Remove from hold">
                    <X className="size-3.5" />
                  </Button>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
