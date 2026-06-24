import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { LegalHoldDetail } from "@/components/legal-holds/legal-hold-detail"

export const metadata = { title: "Legal Hold — Sentinel" }

export default async function LegalHoldDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Legal Hold"
        description="Review the hold and the communications it preserves"
        actions={
          <Button render={<Link href="/legal-holds" />} variant="outline" size="sm">
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">All holds</span>
          </Button>
        }
      />
      <div className="p-4 lg:p-6">
        <LegalHoldDetail id={id} />
      </div>
    </div>
  )
}
