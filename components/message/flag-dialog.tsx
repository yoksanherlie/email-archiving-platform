"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Flag } from "lucide-react"
import { FLAG_REASON_LABELS, type FlagReason } from "@/lib/types"
import { Button } from "@/components/ui/button"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const REASON_ITEMS = FLAG_REASON_LABELS as Record<string, string>
const SEVERITY_ITEMS: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
}

export function FlagDialog({ messageId, oncreated }: { messageId: string; oncreated: () => void }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<string>("market_abuse")
  const [severity, setSeverity] = useState<string>("medium")
  const [note, setNote] = useState("")
  const [submitting, setSubmitting] = useState(false)

  async function submit() {
    setSubmitting(true)
    try {
      const res = await fetch(`/api/messages/${messageId}/flags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, severity, note: note || null }),
      })
      if (!res.ok) throw new Error("Failed")
      toast.success("Flag raised", { description: `${FLAG_REASON_LABELS[reason as FlagReason]} · ${severity}` })
      setNote("")
      setOpen(false)
      oncreated()
    } catch {
      toast.error("Could not raise flag")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <Button variant="destructive" className="w-full" onClick={() => setOpen(true)}>
        <Flag className="size-4" />
        Raise flag
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Raise a compliance flag</DialogTitle>
            <DialogDescription>
              Record a conduct concern against this communication. Flags are auditable.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1.5">
              <Label>Category</Label>
              <Select items={REASON_ITEMS} value={reason} onValueChange={(v) => setReason(v as string)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(FLAG_REASON_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Severity</Label>
              <Select items={SEVERITY_ITEMS} value={severity} onValueChange={(v) => setSeverity(v as string)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SEVERITY_ITEMS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Rationale (optional)</Label>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe the concern for the audit record..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={submit} disabled={submitting}>
              {submitting ? "Raising..." : "Raise flag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
