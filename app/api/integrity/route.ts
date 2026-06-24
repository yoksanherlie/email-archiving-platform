import { NextResponse } from "next/server"
import { verifyAuditChain, CURRENT_OFFICER } from "@/lib/queries"

export const dynamic = "force-dynamic"
export const maxDuration = 60

// Tamper-evidence report: recompute the audit_log hash chain and confirm it
// matches the stored hashes. A break reveals an out-of-band insert/alter/delete.
export async function GET() {
  try {
    const chain = await verifyAuditChain(CURRENT_OFFICER)
    return NextResponse.json({ auditChain: chain })
  } catch (error) {
    console.error("[v0] integrity verification error", error)
    return NextResponse.json({ error: "Integrity verification failed" }, { status: 500 })
  }
}
