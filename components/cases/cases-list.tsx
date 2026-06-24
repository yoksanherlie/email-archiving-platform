"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR, { mutate } from "swr"
import { Plus, FolderOpen, ArrowRight } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CaseStatusBadge, PriorityBadge } from "@/components/risk-badge"
import { fetcher, relativeTime } from "@/lib/ui"
import { toast } from "sonner"
import type { Case } from "@/lib/types"

const PRIORITY_ITEMS: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
}

export function CasesList() {
  const { data, isLoading } = useSWR<{ cases: Case[] }>("/api/cases", fetcher)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [priority, setPriority] = useState("medium")
  const [submitting, setSubmitting] = useState(false)

  async function createCase() {
    if (!title.trim()) {
      toast.error("A case title is required.")
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, priority }),
      })
      if (!res.ok) throw new Error()
      toast.success("Case opened")
      setOpen(false)
      setTitle("")
      setDescription("")
      setPriority("medium")
      mutate("/api/cases")
      mutate("/api/dashboard")
    } catch {
      toast.error("Could not open the case.")
    } finally {
      setSubmitting(false)
    }
  }

  const cases = data?.cases ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {isLoading ? "Loading cases…" : `${cases.length} case${cases.length === 1 ? "" : "s"}`}
        </p>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="size-4" />
          New case
        </Button>
      </div>

      {!isLoading && cases.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <FolderOpen className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium">No investigation cases yet</p>
            <p className="text-sm text-muted-foreground">
              Open a case to group related communications for investigation.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {cases.map((c) => (
            <Link key={c.id} href={`/cases/${c.id}`} className="group">
              <Card className="transition-colors hover:border-primary/40">
                <CardContent className="flex items-center justify-between gap-4 py-4">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{c.reference}</span>
                      <CaseStatusBadge status={c.status} />
                      <PriorityBadge priority={c.priority} />
                    </div>
                    <p className="font-medium leading-tight">{c.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {(c as Case & { message_count?: number }).message_count ?? 0} linked message
                      {((c as Case & { message_count?: number }).message_count ?? 0) === 1 ? "" : "s"} · updated{" "}
                      {relativeTime(c.updated_at)} · {c.assignee}
                    </p>
                  </div>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Open investigation case</DialogTitle>
            <DialogDescription>
              Group related communications under a tracked case reference.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="case-title">Title</Label>
              <Input
                id="case-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Suspected off-channel dealing — trading desk"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="case-desc">Description</Label>
              <Textarea
                id="case-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Summarise the concern and scope of the investigation…"
                rows={3}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Priority</Label>
              <Select items={PRIORITY_ITEMS} value={priority} onValueChange={(v) => setPriority(v as string)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PRIORITY_ITEMS).map(([v, label]) => (
                    <SelectItem key={v} value={v}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button onClick={createCase} disabled={submitting}>
              {submitting ? "Opening…" : "Open case"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
