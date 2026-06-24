"use client"

import { useState } from "react"
import useSWR, { useSWRConfig } from "swr"
import { toast } from "sonner"
import { Sparkles, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { fetcher } from "@/lib/ui"

// Runs supervision in batches against the /api/supervision/scan endpoint until
// no unanalyzed messages remain, surfacing live progress to the officer.
export function ScanButton({ onComplete }: { onComplete?: () => void }) {
  const { data, mutate } = useSWR<{ pending: number }>("/api/supervision/scan", fetcher)
  const { mutate: globalMutate } = useSWRConfig()
  const [running, setRunning] = useState(false)
  const pending = data?.pending ?? 0

  async function runScan() {
    setRunning(true)
    let analyzed = 0
    let flagged = 0
    try {
      // Loop batches until the server reports nothing left to score.
      for (let i = 0; i < 100; i++) {
        const res = await fetch("/api/supervision/scan", { method: "POST" })
        const json = await res.json()
        if (!res.ok) throw new Error(json?.error ?? "Scan failed")
        analyzed += json.analyzed
        flagged += json.flagged
        if (json.analyzed > 0) {
          toast.message(`Scoring communications… ${analyzed} analyzed, ${flagged} flagged`)
        }
        await mutate()
        if (json.remaining === 0 || json.analyzed === 0) break
      }
      toast.success(`Supervision scan complete — ${analyzed} analyzed, ${flagged} auto-flagged`)
      // Refresh any message lists / dashboards currently on screen.
      globalMutate((key) => typeof key === "string" && key.startsWith("/api/"), undefined, { revalidate: true })
      onComplete?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Scan failed")
    } finally {
      setRunning(false)
    }
  }

  return (
    <Button onClick={runScan} disabled={running || pending === 0}>
      {running ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
      {running ? "Scanning…" : pending > 0 ? `Run AI scan (${pending} pending)` : "All analyzed"}
    </Button>
  )
}
