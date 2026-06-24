"use client"

import useSWR from "swr"
import { MessageTable } from "@/components/message-table"
import { fetcher } from "@/lib/ui"
import type { Message } from "@/lib/types"

export function FlaggedList() {
  const { data, isLoading } = useSWR<{ rows: Message[]; total: number }>(
    "/api/messages?flaggedOnly=true&sort=risk&limit=200",
    fetcher,
  )

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {isLoading
          ? "Loading flagged messages…"
          : `${data?.total ?? 0} message${(data?.total ?? 0) === 1 ? "" : "s"} with open flags`}
      </p>
      <MessageTable
        rows={data?.rows ?? []}
        loading={isLoading}
        emptyLabel="No open flags. Everything has been resolved."
      />
    </div>
  )
}
