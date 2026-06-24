"use client"

import useSWR from "swr"
import Link from "next/link"
import {
  Flag,
  FolderPlus,
  FolderCog,
  Link2,
  Eye,
  ShieldQuestion,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { fetcher, formatDate } from "@/lib/ui"
import type { AuditEntry } from "@/lib/types"

const ACTION_META: Record<string, { label: string; icon: typeof Flag }> = {
  "flag.created": { label: "Flag raised", icon: Flag },
  "flag.updated": { label: "Flag updated", icon: Flag },
  "review.updated": { label: "Review status changed", icon: Eye },
  "case.created": { label: "Case opened", icon: FolderPlus },
  "case.updated": { label: "Case status changed", icon: FolderCog },
  "case.message_added": { label: "Message linked to case", icon: Link2 },
}

function humanizeDetail(detail: string): string {
  // Convert snake_case tokens (e.g. "market_abuse") into readable words.
  return detail.replace(/\b[a-z]+(?:_[a-z]+)+\b/g, (token) =>
    token
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" "),
  )
}

function entityHref(e: AuditEntry): string | null {
  if (!e.entity_id) return null
  if (e.entity_type === "message") return `/messages/${e.entity_id}`
  if (e.entity_type === "case") return `/cases/${e.entity_id}`
  return null
}

export function AuditLog() {
  const { data, isLoading } = useSWR<{ entries: AuditEntry[] }>("/api/audit", fetcher)

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    )
  }

  const entries = data?.entries ?? []

  if (entries.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          No audit activity recorded yet.
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="p-0">
        <ol className="divide-y divide-border">
          {entries.map((e) => {
            const meta = ACTION_META[e.action] ?? { label: e.action, icon: ShieldQuestion }
            const Icon = meta.icon
            const href = entityHref(e)
            return (
              <li key={e.id} className="flex items-start gap-3 px-4 py-3">
                <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
                  <Icon className="size-4" />
                </div>
                <div className="flex flex-1 flex-col gap-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-medium">{meta.label}</span>
                    <span className="text-xs text-muted-foreground">by {e.actor}</span>
                  </div>
                  {e.detail && <p className="text-sm text-foreground/80">{humanizeDetail(e.detail)}</p>}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="tabular-nums">{formatDate(e.created_at)}</span>
                    {href && (
                      <Link href={href} className="text-primary hover:underline">
                        View {e.entity_type}
                      </Link>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </CardContent>
    </Card>
  )
}
