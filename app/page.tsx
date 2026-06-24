import Link from "next/link"
import { Archive, Inbox, Flag, ShieldAlert, FolderOpen, CheckCircle2, ArrowRight } from "lucide-react"
import { getDashboardStats, searchMessages } from "@/lib/queries"
import { riskBand } from "@/lib/types"
import { formatDateShort } from "@/lib/ui"
import { PageHeader } from "@/components/page-header"
import { StatCard } from "@/components/stat-card"
import { RiskBadge, ReviewStatusBadge } from "@/components/risk-badge"
import { VolumeChart, ReasonChart } from "@/components/dashboard/charts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export const dynamic = "force-dynamic"

export default async function DashboardPage() {
  const [stats, highRisk] = await Promise.all([
    getDashboardStats(),
    searchMessages({ sort: "risk", limit: 6 }),
  ])

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Surveillance Dashboard"
        description="Communications oversight across the regulated population"
      />
      <div className="flex flex-col gap-6 p-4 md:p-6">
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Archived" value={stats.totalMessages.toLocaleString()} icon={Archive} hint="messages" />
          <StatCard label="Awaiting review" value={stats.unreviewed} icon={Inbox} tone="warning" />
          <StatCard label="Open flags" value={stats.openFlags} icon={Flag} tone="danger" />
          <StatCard label="High risk" value={stats.highRisk} icon={ShieldAlert} tone="danger" hint="score ≥ 60" />
          <StatCard label="Open cases" value={stats.openCases} icon={FolderOpen} tone="default" />
          <StatCard label="Reviewed" value={stats.reviewedToday} icon={CheckCircle2} tone="success" hint="last 24h" />
        </section>

        <section className="grid gap-4 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Archived volume</CardTitle>
              <CardDescription>Captured communications over the last 30 days</CardDescription>
            </CardHeader>
            <CardContent>
              <VolumeChart data={stats.volumeByDay} />
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Flags by category</CardTitle>
              <CardDescription>Conduct risk distribution</CardDescription>
            </CardHeader>
            <CardContent>
              <ReasonChart data={stats.reasonBreakdown} />
            </CardContent>
          </Card>
        </section>

        <section>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div className="space-y-1.5">
                <CardTitle>Highest-risk communications</CardTitle>
                <CardDescription>Surfaced by the supervision model for review</CardDescription>
              </div>
              <Button render={<Link href="/search?sort=risk" />} variant="outline" size="sm">
                View all
                <ArrowRight className="size-4" />
              </Button>
            </CardHeader>
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-6">Subject</TableHead>
                    <TableHead className="hidden md:table-cell">Sender</TableHead>
                    <TableHead className="hidden lg:table-cell">Date</TableHead>
                    <TableHead>Review</TableHead>
                    <TableHead className="pr-6 text-right">Risk</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {highRisk.rows.map((m) => (
                    <TableRow key={m.id} className="group">
                      <TableCell className="pl-6 font-medium">
                        <Link href={`/messages/${m.id}`} className="hover:text-primary hover:underline">
                          {m.subject || "(no subject)"}
                        </Link>
                      </TableCell>
                      <TableCell className="hidden max-w-[200px] truncate text-muted-foreground md:table-cell">
                        {m.sender}
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                        {formatDateShort(m.sent_at)}
                      </TableCell>
                      <TableCell>
                        <ReviewStatusBadge status={m.review_status} />
                      </TableCell>
                      <TableCell className="pr-6 text-right">
                        <RiskBadge score={m.ai_risk_score} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  )
}
