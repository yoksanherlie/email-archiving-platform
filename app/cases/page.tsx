import { PageHeader } from "@/components/page-header"
import { CasesList } from "@/components/cases/cases-list"

export const metadata = { title: "Cases — Sentinel" }

export default function CasesPage() {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Investigation Cases"
        description="Track and manage supervisory investigations across linked communications"
      />
      <div className="p-4 lg:p-6">
        <CasesList />
      </div>
    </div>
  )
}
