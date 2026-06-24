"use client"

import Link from "next/link"
import { Paperclip, Flag, ArrowDownLeft, ArrowUpRight, Users } from "lucide-react"
import type { Message } from "@/lib/types"
import { formatDateShort } from "@/lib/ui"
import { RiskBadge, ReviewStatusBadge } from "@/components/risk-badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const directionIcon = {
  inbound: ArrowDownLeft,
  outbound: ArrowUpRight,
  internal: Users,
}

// ts_headline emits matches wrapped in balanced ⟦…⟧ sentinels. Splitting on the
// markers yields alternating text/match parts (odd indices are matches). React
// escapes each text node, so this is XSS-safe without dangerouslySetInnerHTML.
function Highlighted({ text }: { text: string }) {
  if (!text.includes("⟦")) return <>{text}</>
  return (
    <>
      {text.split(/⟦|⟧/).map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded-sm bg-risk-medium/30 px-0.5 text-foreground">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  )
}

export function MessageTable({
  rows,
  loading = false,
  emptyLabel = "No messages match your filters.",
}: {
  rows: Message[]
  loading?: boolean
  emptyLabel?: string
}) {
  const messages = rows ?? []

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-1 px-6 py-16 text-center">
        <p className="text-sm text-muted-foreground">Loading communications…</p>
      </div>
    )
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-1 px-6 py-16 text-center">
        <p className="text-sm font-medium">{emptyLabel}</p>
        <p className="text-xs text-muted-foreground">Try adjusting the query or filters.</p>
      </div>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-8 pl-6" />
          <TableHead>Subject</TableHead>
          <TableHead className="hidden lg:table-cell">Participants</TableHead>
          <TableHead className="hidden md:table-cell">Date</TableHead>
          <TableHead>Review</TableHead>
          <TableHead className="pr-6 text-right">Risk</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {messages.map((m) => {
          const Dir = directionIcon[m.direction]
          return (
            <TableRow key={m.id} className="cursor-pointer">
              <TableCell className="pl-6 text-muted-foreground">
                <Dir className="size-4" aria-label={m.direction} />
              </TableCell>
              <TableCell className="max-w-[320px]">
                <Link href={`/messages/${m.id}`} className="block">
                  <span className="block truncate font-medium hover:text-primary hover:underline">
                    {m.subject_hl ? <Highlighted text={m.subject_hl} /> : m.subject || "(no subject)"}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {m.snippet ? <Highlighted text={m.snippet} /> : m.body_preview}
                  </span>
                </Link>
              </TableCell>
              <TableCell className="hidden max-w-[220px] lg:table-cell">
                <span className="block truncate text-sm">{m.sender_name || m.sender}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  to {m.recipients.slice(0, 2).join(", ")}
                  {m.recipients.length > 2 ? ` +${m.recipients.length - 2}` : ""}
                </span>
              </TableCell>
              <TableCell className="hidden whitespace-nowrap text-sm text-muted-foreground md:table-cell">
                {formatDateShort(m.sent_at)}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <ReviewStatusBadge status={m.review_status} />
                  {!!m.flag_count && (
                    <span className="inline-flex items-center gap-0.5 text-xs text-risk-critical">
                      <Flag className="size-3" />
                      {m.flag_count}
                    </span>
                  )}
                  {m.has_attachments && <Paperclip className="size-3 text-muted-foreground" />}
                </div>
              </TableCell>
              <TableCell className="pr-6 text-right">
                <RiskBadge score={m.ai_risk_score} />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
