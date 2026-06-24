import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { MessageDetail } from "@/components/message/message-detail"
import { Button } from "@/components/ui/button"

export const dynamic = "force-dynamic"

export default async function MessagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Communication"
        description="Review the captured message and supervision detail"
        actions={
          <Button render={<Link href="/search" />} variant="outline" size="sm">
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">Back</span>
          </Button>
        }
      />
      <MessageDetail id={id} />
    </div>
  )
}
