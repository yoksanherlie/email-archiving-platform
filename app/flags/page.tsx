import { PageHeader } from "@/components/page-header"
import { FlaggedList } from "@/components/flags/flagged-list"

export const metadata = { title: "Flags — Sentinel" }

export default function FlagsPage() {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Flagged Communications"
        description="Messages with open compliance flags requiring resolution"
      />
      <div className="p-4 lg:p-6">
        <FlaggedList />
      </div>
    </div>
  )
}
