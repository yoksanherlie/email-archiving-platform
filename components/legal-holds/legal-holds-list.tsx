"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR, { mutate } from "swr"
import { Plus, Lock, ArrowRight } from "lucide-react"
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
import { fetcher, relativeTime } from "@/lib/ui"
import { toast } from "sonner"
import type { LegalHold } from "@/lib/types"

export function LegalHoldsList() {
  const { data, isLoading } = useSWR<{ holds: LegalHold[] }>("/api/legal-holds", fetcher)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [submitting, setSubmitting] = useState(false)

  async function createHold() {
    if (!name.trim()) {
      toast.error("A hold name is required.")
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch("/api/legal-holds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      })
      if (!res.ok) throw new Error()
      toast.success("Legal hold opened")
      setOpen(false)
      setName("")
      setDescription("")
      mutate("/api/legal-holds")
    } catch {
      toast.error("Could not open the legal hold.")
    } finally {
      setSubmitting(false)
    }
  }

  const holds = data?.holds ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {isLoading ? "Loading holds…" : `${holds.length} hold${holds.length === 1 ? "" : "s"}`}
        </p>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="size-4" />
          New hold
        </Button>
      </div>

      {!isLoading && holds.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Lock className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium">No legal holds</p>
            <p className="text-sm text-muted-foreground">
              Open a hold to suspend retention disposal for communications under investigation or litigation.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {holds.map((h) => (
            <Link key={h.id} href={`/legal-holds/${h.id}`} className="group">
              <Card className="transition-colors hover:border-primary/40">
                <CardContent className="flex items-center justify-between gap-4 py-4">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{h.reference}</span>
                      <span
                        className={
                          h.status === "active"
                            ? "inline-flex items-center gap-1 rounded-md border border-risk-high/30 bg-risk-high/15 px-2 py-0.5 text-xs font-medium text-risk-high"
                            : "inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                        }
                      >
                        {h.status === "active" ? <Lock className="size-3" /> : null}
                        {h.status === "active" ? "Active" : "Released"}
                      </span>
                    </div>
                    <p className="font-medium leading-tight">{h.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {h.message_count ?? 0} message{(h.message_count ?? 0) === 1 ? "" : "s"} held · opened{" "}
                      {relativeTime(h.created_at)} · {h.created_by}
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
            <DialogTitle>Open legal hold</DialogTitle>
            <DialogDescription>
              Suspend retention disposal for the communications you place under this hold.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="hold-name">Name</Label>
              <Input
                id="hold-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. FCA enquiry — commodities desk 2026"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="hold-desc">Description</Label>
              <Textarea
                id="hold-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Matter reference, scope, and instructing authority…"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button onClick={createHold} disabled={submitting}>
              {submitting ? "Opening…" : "Open hold"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
