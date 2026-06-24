import { PageHeader } from "@/components/page-header"
import { SearchWorkspace } from "@/components/search/search-workspace"

export const dynamic = "force-dynamic"

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string }>
}) {
  const { sort } = await searchParams
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Search Archive"
        description="Query the full communications archive and refine with filters"
      />
      <div className="p-4 md:p-6">
        <SearchWorkspace initialSort={sort === "risk" ? "risk" : "recent"} />
      </div>
    </div>
  )
}
