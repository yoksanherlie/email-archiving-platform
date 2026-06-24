import { PageHeader } from "@/components/page-header"
import { AuditLog } from "@/components/audit/audit-log"

export const metadata = { title: "Audit Log — Sentinel" }

export default function AuditPage() {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Audit Log"
        description="Immutable record of every supervisory action for regulatory evidencing"
      />
      <div className="p-4 lg:p-6">
        <AuditLog />
      </div>
    </div>
  )
}
