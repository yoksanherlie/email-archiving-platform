import { PageHeader } from "@/components/page-header"
import { ReviewQueue } from "@/components/review/review-queue"

export const metadata = { title: "Review Queue — Sentinel" }

export default function ReviewPage() {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Review Queue"
        description="Triage captured communications awaiting supervisory review"
      />
      <div className="p-4 lg:p-6">
        <ReviewQueue />
      </div>
    </div>
  )
}
