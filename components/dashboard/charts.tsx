"use client"

import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Area, AreaChart } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { FLAG_REASON_LABELS, type FlagReason } from "@/lib/types"

const volumeConfig = {
  count: { label: "Messages", color: "var(--chart-1)" },
} satisfies ChartConfig

export function VolumeChart({ data }: { data: { day: string; count: number }[] }) {
  const formatted = data.map((d) => ({
    ...d,
    label: new Date(d.day).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
  }))
  return (
    <ChartContainer config={volumeConfig} className="h-[220px] w-full">
      <AreaChart data={formatted} margin={{ left: -16, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} fontSize={11} />
        <YAxis tickLine={false} axisLine={false} fontSize={11} allowDecimals={false} width={32} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <defs>
          <linearGradient id="fillVolume" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-count)" stopOpacity={0.5} />
            <stop offset="95%" stopColor="var(--color-count)" stopOpacity={0.05} />
          </linearGradient>
        </defs>
        <Area dataKey="count" type="monotone" stroke="var(--color-count)" strokeWidth={2} fill="url(#fillVolume)" />
      </AreaChart>
    </ChartContainer>
  )
}

const reasonConfig = {
  count: { label: "Flags", color: "var(--chart-4)" },
} satisfies ChartConfig

export function ReasonChart({ data }: { data: { reason: string; count: number }[] }) {
  const formatted = data.map((d) => ({
    ...d,
    label: FLAG_REASON_LABELS[d.reason as FlagReason] ?? d.reason,
  }))
  if (formatted.length === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
        No flags recorded yet
      </div>
    )
  }
  return (
    <ChartContainer config={reasonConfig} className="h-[220px] w-full">
      <BarChart data={formatted} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid horizontal={false} strokeDasharray="3 3" />
        <XAxis type="number" tickLine={false} axisLine={false} fontSize={11} allowDecimals={false} />
        <YAxis
          type="category"
          dataKey="label"
          tickLine={false}
          axisLine={false}
          width={120}
          fontSize={11}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey="count" fill="var(--color-count)" radius={4} barSize={18} />
      </BarChart>
    </ChartContainer>
  )
}
