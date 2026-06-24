import { type NextRequest, NextResponse } from "next/server"
import { get } from "@vercel/blob"

export const dynamic = "force-dynamic"

// Serves raw .eml message files from the private Blob store.
// Auth/RBAC would be enforced here once authentication is added.
export async function GET(request: NextRequest) {
  const pathname = request.nextUrl.searchParams.get("pathname")
  if (!pathname) return NextResponse.json({ error: "Missing pathname" }, { status: 400 })

  try {
    const result = await get(pathname, {
      access: "private",
      ifNoneMatch: request.headers.get("if-none-match") ?? undefined,
    })
    if (!result) return new NextResponse("Not found", { status: 404 })

    if (result.statusCode === 304) {
      return new NextResponse(null, {
        status: 304,
        headers: { ETag: result.blob.etag, "Cache-Control": "private, no-cache" },
      })
    }

    const download = request.nextUrl.searchParams.get("download") === "true"
    const filename = pathname.split("/").pop() || "message.eml"
    return new NextResponse(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType || "message/rfc822",
        ETag: result.blob.etag,
        "Cache-Control": "private, no-cache",
        ...(download ? { "Content-Disposition": `attachment; filename="${filename}"` } : {}),
      },
    })
  } catch (error) {
    console.error("[v0] file serve error", error)
    return NextResponse.json({ error: "Failed to serve file" }, { status: 500 })
  }
}
