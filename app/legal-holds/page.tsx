import { PageHeader } from "@/components/page-header"
import { LegalHoldsList } from "@/components/legal-holds/legal-holds-list"

export const metadata = { title: "Legal Holds — Sentinel" }

export default function LegalHoldsPage() {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Legal Holds"
        description="Suspend retention disposal for communications under investigation or litigation"
      />
      <div className="p-4 lg:p-6">
        <LegalHoldsList />
      </div>
    </div>
  )
}
