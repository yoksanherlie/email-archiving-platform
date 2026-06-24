"use client"

import { useState } from "react"
import useSWR from "swr"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MessageTable } from "@/components/message-table"
import { ScanButton } from "@/components/supervision/scan-button"
import { fetcher } from "@/lib/ui"
import type { Message } from "@/lib/types"

const TABS = [
  { value: "unreviewed", label: "Unreviewed", query: "reviewStatus=unreviewed&sort=risk" },
  { value: "flagged", label: "Flagged", query: "flaggedOnly=true&sort=risk" },
  { value: "in_review", label: "In review", query: "reviewStatus=in_review&sort=risk" },
  { value: "escalated", label: "Escalated", query: "reviewStatus=escalated&sort=risk" },
]

export function ReviewQueue() {
  const [tab, setTab] = useState("unreviewed")
  const active = TABS.find((t) => t.value === tab) ?? TABS[0]
  const { data, isLoading, mutate } = useSWR<{ rows: Message[]; total: number }>(
    `/api/messages?${active.query}&limit=100`,
    fetcher,
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <ScanButton onComplete={() => mutate()} />
      </div>

      <div>
        <p className="mb-3 text-sm text-muted-foreground">
          {isLoading ? "Loading queue…" : `${data?.total ?? 0} message${(data?.total ?? 0) === 1 ? "" : "s"} in ${active.label.toLowerCase()}`}
        </p>
        <MessageTable rows={data?.rows ?? []} loading={isLoading} emptyLabel={`Nothing ${active.label.toLowerCase()} — queue is clear.`} />
      </div>
    </div>
  )
}
