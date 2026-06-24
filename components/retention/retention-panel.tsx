"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { toast } from "sonner"
import { Archive, Loader2, ShieldCheck, ShieldAlert, Clock } from "lucide-react"
import { fetcher, relativeTime } from "@/lib/ui"
import type { RetentionPolicy } from "@/lib/types"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

interface Overview {
  policies: RetentionPolicy[]
  statusCounts: { status: string; count: number }[]
  pendingExpiry: number
}

interface ChainResult {
  auditChain: { ok: boolean; checked: number; brokenAtId: number | null }
}

export function RetentionPanel() {
  const { data, isLoading, mutate } = useSWR<Overview>("/api/retention", fetcher)
  const [running, setRunning] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [chain, setChain] = useState<ChainResult["auditChain"] | null>(null)

  async function runRetentionCheck() {
    setRunning(true)
    try {
      const res = await fetch("/api/retention", { method: "POST" })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error ?? "Retention check failed")
      toast.success(
        json.marked > 0
          ? `${json.marked} communication${json.marked === 1 ? "" : "s"} marked retention-expired`
          : "No communications are due for expiry",
      )
      mutate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Retention check failed")
    } finally {
      setRunning(false)
    }
  }

  async function verifyChain() {
    setVerifying(true)
    try {
      const res = await fetch("/api/integrity")
      const json: ChainResult = await res.json()
      if (!res.ok) throw new Error("Verification failed")
      setChain(json.auditChain)
      toast[json.auditChain.ok ? "success" : "error"](
        json.auditChain.ok
          ? `Audit chain intact — ${json.auditChain.checked} entries verified`
          : `Tampering detected at audit entry ${json.auditChain.brokenAtId}`,
      )
    } catch {
      toast.error("Integrity verification failed")
    } finally {
      setVerifying(false)
    }
  }

  if (isLoading || !data) {
    return <Skeleton className="h-72 w-full" />
  }

  const counts = Object.fromEntries(data.statusCounts.map((s) => [s.status, s.count]))

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex flex-col gap-1 py-4">
            <span className="text-xs text-muted-foreground">Active (within retention)</span>
            <span className="text-2xl font-semibold tabular-nums">{counts.active ?? 0}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col gap-1 py-4">
            <span className="text-xs text-muted-foreground">Retention expired</span>
            <span className="text-2xl font-semibold tabular-nums">{counts.expired ?? 0}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col gap-1 py-4">
            <span className="text-xs text-muted-foreground">Due for expiry (not held)</span>
            <span className="text-2xl font-semibold tabular-nums text-risk-high">{data.pendingExpiry}</span>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Clock className="size-4" />
            Retention check
          </CardTitle>
          <Button onClick={runRetentionCheck} disabled={running || data.pendingExpiry === 0} size="sm">
            {running ? <Loader2 className="size-4 animate-spin" /> : <Archive className="size-4" />}
            {running
              ? "Running…"
              : data.pendingExpiry > 0
                ? `Run retention check (${data.pendingExpiry} due)`
                : "Nothing due"}
          </Button>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Marks communications past their retention due date as <span className="font-medium">expired</span>.
            Messages under an active legal hold are skipped. This proof-of-concept marks records only — it does not
            physically delete them.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Retention policies</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {data.policies.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium capitalize">{p.channel ?? "Default (all channels)"}</p>
                {p.description && <p className="truncate text-xs text-muted-foreground">{p.description}</p>}
              </div>
              <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                {p.retention_months} months
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <ShieldCheck className="size-4" />
            WORM integrity
          </CardTitle>
          <Button onClick={verifyChain} disabled={verifying} size="sm" variant="outline">
            {verifying ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            {verifying ? "Verifying…" : "Verify audit chain"}
          </Button>
        </CardHeader>
        <CardContent>
          {chain ? (
            chain.ok ? (
              <p className="flex items-center gap-2 text-sm text-risk-low">
                <ShieldCheck className="size-4" />
                Audit chain intact — {chain.checked} entries verified, no tampering detected.
              </p>
            ) : (
              <p className="flex items-center gap-2 text-sm text-risk-critical">
                <ShieldAlert className="size-4" />
                Tampering detected — chain breaks at audit entry {chain.brokenAtId}.
              </p>
            )
          ) : (
            <p className="text-sm text-muted-foreground">
              Recompute the append-only audit log&apos;s SHA-256 hash chain and confirm no entry has been inserted,
              altered, or removed out of band.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
