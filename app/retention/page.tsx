import { PageHeader } from "@/components/page-header"
import { RetentionPanel } from "@/components/retention/retention-panel"

export const metadata = { title: "Retention — Sentinel" }

export default function RetentionPage() {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Retention & WORM"
        description="Retention policies, expiry, and tamper-evidence for the immutable archive"
      />
      <div className="p-4 lg:p-6">
        <RetentionPanel />
      </div>
    </div>
  )
}
