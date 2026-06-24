"use client"

import { useState } from "react"
import useSWR from "swr"
import { Search, Flag, X, Loader2 } from "lucide-react"
import { fetcher } from "@/lib/ui"
import type { Message } from "@/lib/types"
import { MessageTable } from "@/components/message-table"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const RISK_OPTIONS = [
  { value: "0", label: "Any risk" },
  { value: "35", label: "Medium and above" },
  { value: "60", label: "High and above" },
  { value: "80", label: "Critical only" },
]

const REVIEW_ITEMS: Record<string, string> = {
  all: "All statuses",
  unreviewed: "Unreviewed",
  in_review: "In review",
  cleared: "Cleared",
  escalated: "Escalated",
}
const DIRECTION_ITEMS: Record<string, string> = {
  all: "Any direction",
  inbound: "Inbound",
  outbound: "Outbound",
  internal: "Internal",
}
const RISK_ITEMS: Record<string, string> = Object.fromEntries(RISK_OPTIONS.map((o) => [o.value, o.label]))
const SORT_ITEMS: Record<string, string> = { recent: "Most recent", risk: "Highest risk" }

interface Filters {
  q: string
  participant: string
  reviewStatus: string
  direction: string
  minRisk: string
  sort: string
  flaggedOnly: boolean
  from: string
  to: string
}

const DEFAULTS: Filters = {
  q: "",
  participant: "",
  reviewStatus: "all",
  direction: "all",
  minRisk: "0",
  sort: "recent",
  flaggedOnly: false,
  from: "",
  to: "",
}

export function SearchWorkspace({ initialSort = "recent" }: { initialSort?: string }) {
  const [draft, setDraft] = useState<Filters>({ ...DEFAULTS, sort: initialSort })
  const [applied, setApplied] = useState<Filters>({ ...DEFAULTS, sort: initialSort })

  const params = new URLSearchParams()
  if (applied.q) params.set("q", applied.q)
  if (applied.participant) params.set("participant", applied.participant)
  if (applied.reviewStatus !== "all") params.set("reviewStatus", applied.reviewStatus)
  if (applied.direction !== "all") params.set("direction", applied.direction)
  if (applied.minRisk !== "0") params.set("minRisk", applied.minRisk)
  if (applied.flaggedOnly) params.set("flaggedOnly", "true")
  if (applied.from) params.set("from", applied.from)
  if (applied.to) params.set("to", applied.to)
  params.set("sort", applied.sort)
  params.set("limit", "100")

  const { data, isLoading } = useSWR<{ rows: Message[]; total: number }>(
    `/api/messages?${params.toString()}`,
    fetcher,
    { keepPreviousData: true },
  )

  function apply() {
    setApplied(draft)
  }
  function reset() {
    setDraft({ ...DEFAULTS, sort: draft.sort })
    setApplied({ ...DEFAULTS, sort: draft.sort })
  }
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const activeCount =
    (applied.q ? 1 : 0) +
    (applied.participant ? 1 : 0) +
    (applied.reviewStatus !== "all" ? 1 : 0) +
    (applied.direction !== "all" ? 1 : 0) +
    (applied.minRisk !== "0" ? 1 : 0) +
    (applied.flaggedOnly ? 1 : 0) +
    (applied.from || applied.to ? 1 : 0)

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            apply()
          }}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={draft.q}
                onChange={(e) => set("q", e.target.value)}
                placeholder="Search subject, body, or sender..."
                className="h-10 pl-9"
              />
            </div>
            <Button type="submit" size="lg" className="h-10">
              Search
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">Participant</Label>
              <Input
                value={draft.participant}
                onChange={(e) => set("participant", e.target.value)}
                placeholder="email address"
                className="h-9"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">Review status</Label>
              <Select items={REVIEW_ITEMS} value={draft.reviewStatus} onValueChange={(v) => set("reviewStatus", v as string)}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="unreviewed">Unreviewed</SelectItem>
                  <SelectItem value="in_review">In review</SelectItem>
                  <SelectItem value="cleared">Cleared</SelectItem>
                  <SelectItem value="escalated">Escalated</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">Direction</Label>
              <Select items={DIRECTION_ITEMS} value={draft.direction} onValueChange={(v) => set("direction", v as string)}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any direction</SelectItem>
                  <SelectItem value="inbound">Inbound</SelectItem>
                  <SelectItem value="outbound">Outbound</SelectItem>
                  <SelectItem value="internal">Internal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">Risk level</Label>
              <Select items={RISK_ITEMS} value={draft.minRisk} onValueChange={(v) => set("minRisk", v as string)}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RISK_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">From date</Label>
              <Input type="date" value={draft.from} onChange={(e) => set("from", e.target.value)} className="h-9" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">To date</Label>
              <Input type="date" value={draft.to} onChange={(e) => set("to", e.target.value)} className="h-9" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">Sort by</Label>
              <Select items={SORT_ITEMS} value={draft.sort} onValueChange={(v) => set("sort", v as string)}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">Most recent</SelectItem>
                  <SelectItem value="risk">Highest risk</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">Flagged</Label>
              <Button
                type="button"
                variant={draft.flaggedOnly ? "default" : "outline"}
                className="h-9 justify-start"
                onClick={() => set("flaggedOnly", !draft.flaggedOnly)}
              >
                <Flag className="size-4" />
                Flagged only
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <Button type="button" variant="ghost" size="sm" onClick={reset} disabled={activeCount === 0}>
              <X className="size-4" />
              Clear filters
            </Button>
            <span className="text-xs text-muted-foreground">
              {activeCount > 0 ? `${activeCount} filter${activeCount > 1 ? "s" : ""} active` : "No filters"}
            </span>
          </div>
        </form>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-border px-6 py-3">
          <h2 className="text-sm font-medium">
            {isLoading && !data ? "Searching..." : `${data?.total ?? 0} result${(data?.total ?? 0) === 1 ? "" : "s"}`}
          </h2>
          {isLoading && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
        </div>
        <MessageTable rows={data?.rows ?? []} loading={isLoading && !data} />
      </Card>
    </div>
  )
}
