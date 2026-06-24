"use client"

import { useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { FolderPlus } from "lucide-react"
import { fetcher } from "@/lib/ui"
import type { Case } from "@/lib/types"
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

export function AddToCaseDialog({ messageId }: { messageId: string }) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<"existing" | "new">("existing")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const { data, mutate } = useSWR<{ cases: Case[] }>(open ? "/api/cases" : null, fetcher)

  async function addExisting(caseId: string) {
    setSubmitting(true)
    try {
      const res = await fetch(`/api/cases/${caseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addMessageId: messageId }),
      })
      if (!res.ok) throw new Error()
      toast.success("Linked to case")
      setOpen(false)
    } catch {
      toast.error("Could not link to case")
    } finally {
      setSubmitting(false)
    }
  }

  async function createNew() {
    if (!title.trim()) return
    setSubmitting(true)
    try {
      const res = await fetch(`/api/cases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, priority: "medium", messageIds: [messageId] }),
      })
      if (!res.ok) throw new Error()
      toast.success("Case opened", { description: title })
      setTitle("")
      setDescription("")
      setOpen(false)
      mutate()
    } catch {
      toast.error("Could not open case")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <Button variant="outline" className="w-full" onClick={() => setOpen(true)}>
        <FolderPlus className="size-4" />
        Add to case
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add to investigation case</DialogTitle>
            <DialogDescription>Link this communication to a new or existing case file.</DialogDescription>
          </DialogHeader>

          <div className="flex gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setMode("existing")}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${mode === "existing" ? "bg-background shadow-sm" : "text-muted-foreground"}`}
            >
              Existing case
            </button>
            <button
              type="button"
              onClick={() => setMode("new")}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${mode === "new" ? "bg-background shadow-sm" : "text-muted-foreground"}`}
            >
              New case
            </button>
          </div>

          {mode === "existing" ? (
            <div className="flex max-h-64 flex-col gap-2 overflow-y-auto py-1">
              {data?.cases?.length ? (
                data.cases.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => addExisting(c.id)}
                    className="flex items-center justify-between rounded-lg border border-border p-3 text-left transition-colors hover:bg-muted disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{c.title}</p>
                      <p className="text-xs text-muted-foreground">{c.reference}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">{c.message_count ?? 0} msgs</span>
                  </button>
                ))
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">No cases yet. Create one.</p>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4 py-1">
              <div className="flex flex-col gap-1.5">
                <Label>Case title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Suspected front-running — Desk 3" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Summary (optional)</Label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
                  Cancel
                </Button>
                <Button onClick={createNew} disabled={submitting || !title.trim()}>
                  {submitting ? "Opening..." : "Open case"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
