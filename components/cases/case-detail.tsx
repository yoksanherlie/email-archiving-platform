"use client"

import useSWR, { mutate } from "swr"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { MessageTable } from "@/components/message-table"
import { CaseStatusBadge, PriorityBadge } from "@/components/risk-badge"
import { fetcher, formatDate } from "@/lib/ui"
import { toast } from "sonner"
import type { Case, Message } from "@/lib/types"

const STATUS_FLOW = [
  { value: "open", label: "Open" },
  { value: "investigating", label: "Investigating" },
  { value: "escalated", label: "Escalate" },
  { value: "closed", label: "Close" },
]

export function CaseDetail({ id }: { id: string }) {
  const { data, isLoading } = useSWR<{ case: Case; messages: Message[] }>(`/api/cases/${id}`, fetcher)

  async function setStatus(status: string) {
    try {
      const res = await fetch(`/api/cases/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) throw new Error()
      toast.success(`Case ${status}`)
      mutate(`/api/cases/${id}`)
      mutate("/api/dashboard")
    } catch {
      toast.error("Could not update the case.")
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!data?.case) {
    return <p className="text-sm text-muted-foreground">Case not found.</p>
  }

  const c = data.case

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">{c.reference}</span>
                <CaseStatusBadge status={c.status} />
                <PriorityBadge priority={c.priority} />
              </div>
              <CardTitle className="text-xl">{c.title}</CardTitle>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {c.description && <p className="text-sm leading-relaxed text-foreground/90">{c.description}</p>}
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">Assignee</p>
              <p className="font-medium">{c.assignee}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Opened by</p>
              <p className="font-medium">{c.created_by}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Opened</p>
              <p className="font-medium">{formatDate(c.created_at)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Last updated</p>
              <p className="font-medium">{formatDate(c.updated_at)}</p>
            </div>
          </div>
          <Separator />
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-muted-foreground">Update status</p>
            <div className="flex flex-wrap gap-2">
              {STATUS_FLOW.map((s) => (
                <Button
                  key={s.value}
                  variant={c.status === s.value ? "default" : "outline"}
                  size="sm"
                  disabled={c.status === s.value}
                  onClick={() => setStatus(s.value)}
                >
                  {s.label}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div>
        <h2 className="mb-3 text-sm font-medium">Linked communications ({data.messages.length})</h2>
        <MessageTable
          rows={data.messages}
          emptyLabel="No communications linked yet. Add messages from the archive or review screens."
        />
      </div>
    </div>
  )
}
