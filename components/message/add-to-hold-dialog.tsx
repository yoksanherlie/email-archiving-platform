"use client"

import { useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { Lock } from "lucide-react"
import { fetcher } from "@/lib/ui"
import type { LegalHold } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function AddToHoldDialog({ messageId, onChanged }: { messageId: string; onChanged?: () => void }) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<"existing" | "new">("existing")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const { data, mutate } = useSWR<{ holds: LegalHold[] }>(open ? "/api/legal-holds" : null, fetcher)

  async function addExisting(holdId: string) {
    setSubmitting(true)
    try {
      const res = await fetch(`/api/legal-holds/${holdId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addMessageId: messageId }),
      })
      if (!res.ok) throw new Error()
      toast.success("Placed under legal hold")
      setOpen(false)
      onChanged?.()
    } catch {
      toast.error("Could not place under hold")
    } finally {
      setSubmitting(false)
    }
  }

  async function createNew() {
    if (!name.trim()) return
    setSubmitting(true)
    try {
      const res = await fetch(`/api/legal-holds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, messageIds: [messageId] }),
      })
      if (!res.ok) throw new Error()
      toast.success("Legal hold opened", { description: name })
      setName("")
      setDescription("")
      setOpen(false)
      mutate()
      onChanged?.()
    } catch {
      toast.error("Could not open legal hold")
    } finally {
      setSubmitting(false)
    }
  }

  const activeHolds = (data?.holds ?? []).filter((h) => h.status === "active")

  return (
    <>
      <Button variant="outline" className="w-full" onClick={() => setOpen(true)}>
        <Lock className="size-4" />
        Add to legal hold
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Place under legal hold</DialogTitle>
            <DialogDescription>Suspend retention disposal for this communication.</DialogDescription>
          </DialogHeader>

          <div className="flex gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setMode("existing")}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${mode === "existing" ? "bg-background shadow-sm" : "text-muted-foreground"}`}
            >
              Existing hold
            </button>
            <button
              type="button"
              onClick={() => setMode("new")}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${mode === "new" ? "bg-background shadow-sm" : "text-muted-foreground"}`}
            >
              New hold
            </button>
          </div>

          {mode === "existing" ? (
            <div className="flex max-h-64 flex-col gap-2 overflow-y-auto py-1">
              {activeHolds.length ? (
                activeHolds.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => addExisting(h.id)}
                    className="flex items-center justify-between rounded-lg border border-border p-3 text-left transition-colors hover:bg-muted disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{h.name}</p>
                      <p className="text-xs text-muted-foreground">{h.reference}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">{h.message_count ?? 0} held</span>
                  </button>
                ))
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">No active holds. Create one.</p>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4 py-1">
              <div className="flex flex-col gap-1.5">
                <Label>Hold name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. FCA enquiry — commodities desk" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Description (optional)</Label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
                  Cancel
                </Button>
                <Button onClick={createNew} disabled={submitting || !name.trim()}>
                  {submitting ? "Opening…" : "Open hold"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
