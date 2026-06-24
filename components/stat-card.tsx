import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = "default",
}: {
  label: string
  value: string | number
  icon: LucideIcon
  hint?: string
  tone?: "default" | "warning" | "danger" | "success"
}) {
  const toneClasses = {
    default: "text-primary bg-primary/10",
    warning: "text-risk-medium-foreground bg-risk-medium/20",
    danger: "text-risk-critical bg-risk-critical/10",
    success: "text-risk-low bg-risk-low/10",
  }[tone]

  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className={cn("flex size-8 items-center justify-center rounded-md", toneClasses)}>
          <Icon className="size-4" />
        </span>
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className="text-3xl font-semibold tabular-nums tracking-tight">{value}</span>
        {hint && <span className="pb-1 text-xs text-muted-foreground">{hint}</span>}
      </div>
    </Card>
  )
}
