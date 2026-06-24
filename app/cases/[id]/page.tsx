import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { CaseDetail } from "@/components/cases/case-detail"

export const metadata = { title: "Case — Sentinel" }

export default async function CaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Investigation Case"
        description="Review case detail and linked communications"
        actions={
          <Button render={<Link href="/cases" />} variant="outline" size="sm">
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">All cases</span>
          </Button>
        }
      />
      <div className="p-4 lg:p-6">
        <CaseDetail id={id} />
      </div>
    </div>
  )
}
