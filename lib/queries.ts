import { query } from "./db"
import type { Message, Attachment, Flag, Case, AuditEntry, RetentionPolicy, LegalHold } from "./types"

// A fixed "current officer" until auth is added.
export const CURRENT_OFFICER = "r.chen@meridian-capital.eu"

export async function logAudit(
  actor: string,
  action: string,
  entityType: string,
  entityId: string | null,
  detail: string,
) {
  await query(
    `INSERT INTO audit_log (actor, action, entity_type, entity_id, detail) VALUES ($1,$2,$3,$4,$5)`,
    [actor, action, entityType, entityId, detail],
  )
}

export interface SearchParams {
  q?: string
  reviewStatus?: string
  direction?: string
  minRisk?: number
  flaggedOnly?: boolean
  participant?: string
  from?: string // ISO date
  to?: string // ISO date
  sort?: "recent" | "risk"
  limit?: number
  offset?: number
}

export async function searchMessages(p: SearchParams): Promise<{ rows: Message[]; total: number }> {
  const where: string[] = []
  const args: unknown[] = []
  let i = 1

  if (p.q && p.q.trim()) {
    where.push(`to_tsvector('english', coalesce(m.subject,'') || ' ' || coalesce(m.body_text,'') || ' ' || coalesce(m.sender,'')) @@ plainto_tsquery('english', $${i})`)
    args.push(p.q.trim())
    i++
  }
  if (p.reviewStatus && p.reviewStatus !== "all") {
    where.push(`m.review_status = $${i}`)
    args.push(p.reviewStatus)
    i++
  }
  if (p.direction && p.direction !== "all") {
    where.push(`m.direction = $${i}`)
    args.push(p.direction)
    i++
  }
  if (typeof p.minRisk === "number" && p.minRisk > 0) {
    where.push(`m.ai_risk_score >= $${i}`)
    args.push(p.minRisk)
    i++
  }
  if (p.participant && p.participant.trim()) {
    where.push(`(m.sender ILIKE $${i} OR EXISTS (SELECT 1 FROM unnest(m.recipients) r WHERE r ILIKE $${i}))`)
    args.push(`%${p.participant.trim()}%`)
    i++
  }
  if (p.from) {
    where.push(`m.sent_at >= $${i}`)
    args.push(p.from)
    i++
  }
  if (p.to) {
    where.push(`m.sent_at <= $${i}`)
    args.push(p.to)
    i++
  }
  if (p.flaggedOnly) {
    where.push(`EXISTS (SELECT 1 FROM flags f WHERE f.message_id = m.id AND f.status = 'open')`)
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : ""
  const orderSql = p.sort === "risk" ? `ORDER BY m.ai_risk_score DESC, m.sent_at DESC` : `ORDER BY m.sent_at DESC`
  const limit = Math.min(p.limit ?? 50, 200)
  const offset = p.offset ?? 0

  const countRes = await query<{ count: string }>(`SELECT count(*)::text AS count FROM messages m ${whereSql}`, args)
  const total = Number(countRes.rows[0]?.count ?? 0)

  // When there is a text query, return highlighted snippets via ts_headline.
  // q is param $1 (pushed first when present). Markers are rare sentinel chars
  // (not HTML) so the client can render <mark> safely without dangerouslySetInnerHTML.
  const hasQuery = !!(p.q && p.q.trim())
  const headlineSql = hasQuery
    ? `,
       ts_headline('english', coalesce(m.subject,''), plainto_tsquery('english', $1),
         'StartSel=⟦,StopSel=⟧,HighlightAll=TRUE') AS subject_hl,
       ts_headline('english', m.body_text, plainto_tsquery('english', $1),
         'StartSel=⟦,StopSel=⟧,MaxFragments=2,MinWords=4,MaxWords=20,FragmentDelimiter= … ') AS snippet`
    : ``

  const res = await query<Message & { flag_count: string; attachment_count: string }>(
    `SELECT m.*,
       (SELECT count(*) FROM flags f WHERE f.message_id = m.id AND f.status = 'open')::int AS flag_count,
       (SELECT count(*) FROM attachments a WHERE a.message_id = m.id)::int AS attachment_count${headlineSql}
     FROM messages m
     ${whereSql}
     ${orderSql}
     LIMIT ${limit} OFFSET ${offset}`,
    args,
  )
  return { rows: res.rows as unknown as Message[], total }
}

export async function getMessage(id: string): Promise<Message | null> {
  const res = await query<Message>(
    `SELECT m.*,
       EXISTS (
         SELECT 1 FROM legal_hold_messages lhm
         JOIN legal_holds lh ON lh.id = lhm.hold_id
         WHERE lhm.message_id = m.id AND lh.status = 'active'
       ) AS on_hold
     FROM messages m WHERE m.id = $1`,
    [id],
  )
  return (res.rows[0] as Message) ?? null
}

export async function getThread(threadId: string, excludeId?: string): Promise<Message[]> {
  const res = await query<Message>(
    `SELECT * FROM messages WHERE thread_id = $1 ${excludeId ? "AND id <> $2" : ""} ORDER BY sent_at ASC`,
    excludeId ? [threadId, excludeId] : [threadId],
  )
  return res.rows as Message[]
}

export async function getAttachments(messageId: string): Promise<Attachment[]> {
  const res = await query<Attachment>(`SELECT * FROM attachments WHERE message_id = $1 ORDER BY filename`, [messageId])
  return res.rows as Attachment[]
}

export async function getFlagsForMessage(messageId: string): Promise<Flag[]> {
  const res = await query<Flag>(`SELECT * FROM flags WHERE message_id = $1 ORDER BY created_at DESC`, [messageId])
  return res.rows as Flag[]
}

export async function createFlag(input: {
  messageId: string
  reason: string
  severity: string
  note: string | null
  flaggedBy: string
}): Promise<Flag> {
  const { nanoid } = await import("nanoid")
  const id = nanoid(12)
  const res = await query<Flag>(
    `INSERT INTO flags (id, message_id, reason, severity, note, flagged_by, status)
     VALUES ($1,$2,$3,$4,$5,$6,'open') RETURNING *`,
    [id, input.messageId, input.reason, input.severity, input.note, input.flaggedBy],
  )
  await logAudit(input.flaggedBy, "flag.created", "message", input.messageId, `Flagged as ${input.reason} (${input.severity})`)
  return res.rows[0] as Flag
}

export async function updateFlagStatus(flagId: string, status: string, actor: string): Promise<void> {
  await query(
    `UPDATE flags SET status = $1, resolved_at = CASE WHEN $1 <> 'open' THEN now() ELSE NULL END WHERE id = $2`,
    [status, flagId],
  )
  await logAudit(actor, "flag.updated", "flag", flagId, `Flag marked ${status}`)
}

export async function setReviewStatus(messageId: string, status: string, actor: string): Promise<void> {
  await query(`UPDATE messages SET review_status = $1 WHERE id = $2`, [status, messageId])
  await logAudit(actor, "review.updated", "message", messageId, `Review status set to ${status}`)
}

export async function listCases(): Promise<Case[]> {
  const res = await query<Case>(
    `SELECT c.*, (SELECT count(*) FROM case_messages cm WHERE cm.case_id = c.id)::int AS message_count
     FROM cases c ORDER BY
       CASE c.status WHEN 'escalated' THEN 0 WHEN 'investigating' THEN 1 WHEN 'open' THEN 2 ELSE 3 END,
       c.updated_at DESC`,
  )
  return res.rows as Case[]
}

export async function getCase(id: string): Promise<{ case: Case | null; messages: Message[] }> {
  const c = await query<Case>(`SELECT * FROM cases WHERE id = $1`, [id])
  if (!c.rows[0]) return { case: null, messages: [] }
  const msgs = await query<Message>(
    `SELECT m.* FROM messages m JOIN case_messages cm ON cm.message_id = m.id
     WHERE cm.case_id = $1 ORDER BY m.sent_at ASC`,
    [id],
  )
  return { case: c.rows[0] as Case, messages: msgs.rows as Message[] }
}

export async function createCase(input: {
  title: string
  description: string | null
  priority: string
  createdBy: string
  messageIds?: string[]
}): Promise<Case> {
  const { nanoid } = await import("nanoid")
  const id = nanoid(12)
  const countRes = await query<{ count: string }>(`SELECT count(*)::text AS count FROM cases`)
  const ref = `CASE-2026-${String(Number(countRes.rows[0].count) + 43).padStart(4, "0")}`
  const res = await query<Case>(
    `INSERT INTO cases (id, reference, title, description, status, priority, assignee, created_by)
     VALUES ($1,$2,$3,$4,'open',$5,$6,$6) RETURNING *`,
    [id, ref, input.title, input.description, input.priority, input.createdBy],
  )
  if (input.messageIds?.length) {
    for (const mid of input.messageIds) {
      await query(
        `INSERT INTO case_messages (case_id, message_id, added_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
        [id, mid, input.createdBy],
      )
    }
  }
  await logAudit(input.createdBy, "case.created", "case", id, `Opened ${ref}: ${input.title}`)
  return res.rows[0] as Case
}

export async function updateCaseStatus(id: string, status: string, actor: string): Promise<void> {
  await query(`UPDATE cases SET status = $1, updated_at = now() WHERE id = $2`, [status, id])
  await logAudit(actor, "case.updated", "case", id, `Status set to ${status}`)
}

export async function addMessageToCase(caseId: string, messageId: string, actor: string): Promise<void> {
  await query(
    `INSERT INTO case_messages (case_id, message_id, added_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
    [caseId, messageId, actor],
  )
  await query(`UPDATE cases SET updated_at = now() WHERE id = $1`, [caseId])
  await logAudit(actor, "case.message_added", "case", caseId, `Linked message ${messageId}`)
}

// Identity used for AI-generated flags so they are distinguishable from
// officer-raised ones in the audit trail and flags list.
export const AI_SUPERVISOR = "AI Supervisor"
// Score at or above which the engine auto-raises a flag for officer review.
export const AUTO_FLAG_THRESHOLD = 60

export async function applyAiAnalysis(
  messageId: string,
  result: {
    risk_score: number
    risk_labels: string[]
    rationale: string
    recommend_flag: boolean
    flag_reason: string | null
    flag_severity: string | null
  },
  model: string,
): Promise<{ flagged: boolean }> {
  const score = Math.round(result.risk_score)
  await query(
    `UPDATE messages
       SET ai_risk_score = $1, ai_risk_labels = $2, ai_rationale = $3,
           ai_analyzed_at = now(), ai_model = $4
     WHERE id = $5`,
    [score, result.risk_labels, result.rationale, model, messageId],
  )
  await logAudit(AI_SUPERVISOR, "ai.analyzed", "message", messageId, `Scored ${score}/100 via ${model}`)

  // Auto-flag high-risk messages, but only once (don't duplicate AI flags).
  const shouldFlag = result.recommend_flag || score >= AUTO_FLAG_THRESHOLD
  if (!shouldFlag) return { flagged: false }

  const existing = await query<{ id: string }>(
    `SELECT id FROM flags WHERE message_id = $1 AND flagged_by = $2 AND status = 'open' LIMIT 1`,
    [messageId, AI_SUPERVISOR],
  )
  if (existing.rows.length > 0) return { flagged: false }

  const reason = result.flag_reason ?? result.risk_labels[0] ?? "other"
  const severity = result.flag_severity ?? (score >= 80 ? "critical" : score >= 60 ? "high" : "medium")
  const { nanoid } = await import("nanoid")
  await query(
    `INSERT INTO flags (id, message_id, reason, severity, note, flagged_by, status)
     VALUES ($1,$2,$3,$4,$5,$6,'open')`,
    [nanoid(12), messageId, reason, severity, `Auto-flagged by AI supervision: ${result.rationale}`, AI_SUPERVISOR],
  )
  await logAudit(AI_SUPERVISOR, "flag.created", "message", messageId, `Auto-flagged as ${reason} (${severity})`)
  return { flagged: true }
}

export async function listUnanalyzedMessages(limit = 25): Promise<Message[]> {
  const res = await query<Message>(
    `SELECT * FROM messages WHERE ai_analyzed_at IS NULL ORDER BY sent_at DESC LIMIT $1`,
    [limit],
  )
  return res.rows as Message[]
}

export async function countUnanalyzed(): Promise<number> {
  const res = await query<{ count: string }>(
    `SELECT count(*)::text AS count FROM messages WHERE ai_analyzed_at IS NULL`,
  )
  return Number(res.rows[0]?.count ?? 0)
}

export async function listAudit(limit = 100): Promise<AuditEntry[]> {
  const res = await query<AuditEntry>(`SELECT * FROM audit_log ORDER BY created_at DESC LIMIT $1`, [limit])
  return res.rows as AuditEntry[]
}

export interface DashboardStats {
  totalMessages: number
  unreviewed: number
  openFlags: number
  highRisk: number
  openCases: number
  reviewedToday: number
  riskBuckets: { band: string; count: number }[]
  reasonBreakdown: { reason: string; count: number }[]
  volumeByDay: { day: string; count: number }[]
}

// ============================================================
// Retention
// ============================================================

export async function listRetentionPolicies(): Promise<RetentionPolicy[]> {
  const res = await query<RetentionPolicy>(
    `SELECT * FROM retention_policies ORDER BY channel NULLS FIRST`,
  )
  return res.rows as RetentionPolicy[]
}

export interface RetentionOverview {
  policies: RetentionPolicy[]
  statusCounts: { status: string; count: number }[]
  pendingExpiry: number // due (past retention_due_at), still active, not on hold
}

export async function getRetentionOverview(): Promise<RetentionOverview> {
  const [policies, counts, pending] = await Promise.all([
    listRetentionPolicies(),
    query<{ status: string; count: string }>(
      `SELECT retention_status AS status, count(*)::text AS count FROM messages GROUP BY retention_status`,
    ),
    query<{ count: string }>(
      `SELECT count(*)::text AS count FROM messages m
       WHERE m.retention_status = 'active'
         AND m.retention_due_at IS NOT NULL
         AND m.retention_due_at < now()
         AND NOT EXISTS (
           SELECT 1 FROM legal_hold_messages lhm
           JOIN legal_holds lh ON lh.id = lhm.hold_id
           WHERE lhm.message_id = m.id AND lh.status = 'active'
         )`,
    ),
  ])
  return {
    policies,
    statusCounts: counts.rows.map((r) => ({ status: r.status, count: Number(r.count) })),
    pendingExpiry: Number(pending.rows[0]?.count ?? 0),
  }
}

// Mark due, non-held messages as 'expired'. POC: no physical deletion --
// the schema reserves 'destroyed'/disposed_at for a later approval+purge flow.
// Messages under an active legal hold are skipped (disposal suspended).
export async function markExpiredMessages(actor: string): Promise<{ marked: number }> {
  const res = await query<{ id: string }>(
    `UPDATE messages m
       SET retention_status = 'expired'
     WHERE m.retention_status = 'active'
       AND m.retention_due_at IS NOT NULL
       AND m.retention_due_at < now()
       AND NOT EXISTS (
         SELECT 1 FROM legal_hold_messages lhm
         JOIN legal_holds lh ON lh.id = lhm.hold_id
         WHERE lhm.message_id = m.id AND lh.status = 'active'
       )
     RETURNING m.id`,
  )
  const marked = res.rowCount ?? 0
  await logAudit(actor, "retention.marked_expired", "retention", null, `Marked ${marked} message(s) as retention-expired`)
  return { marked }
}

export async function listExpiredMessages(limit = 50): Promise<Message[]> {
  const res = await query<Message>(
    `SELECT * FROM messages WHERE retention_status = 'expired' ORDER BY retention_due_at ASC LIMIT $1`,
    [limit],
  )
  return res.rows as Message[]
}

// ============================================================
// Legal hold
// ============================================================

export async function listLegalHolds(): Promise<LegalHold[]> {
  const res = await query<LegalHold>(
    `SELECT lh.*, (SELECT count(*) FROM legal_hold_messages lhm WHERE lhm.hold_id = lh.id)::int AS message_count
     FROM legal_holds lh
     ORDER BY CASE lh.status WHEN 'active' THEN 0 ELSE 1 END, lh.created_at DESC`,
  )
  return res.rows as LegalHold[]
}

export async function getLegalHold(id: string): Promise<{ hold: LegalHold | null; messages: Message[] }> {
  const h = await query<LegalHold>(`SELECT * FROM legal_holds WHERE id = $1`, [id])
  if (!h.rows[0]) return { hold: null, messages: [] }
  const msgs = await query<Message>(
    `SELECT m.* FROM messages m
     JOIN legal_hold_messages lhm ON lhm.message_id = m.id
     WHERE lhm.hold_id = $1 ORDER BY m.sent_at ASC`,
    [id],
  )
  return { hold: h.rows[0] as LegalHold, messages: msgs.rows as Message[] }
}

export async function createLegalHold(input: {
  name: string
  description: string | null
  createdBy: string
  messageIds?: string[]
}): Promise<LegalHold> {
  const { nanoid } = await import("nanoid")
  const id = nanoid(12)
  const countRes = await query<{ count: string }>(`SELECT count(*)::text AS count FROM legal_holds`)
  const ref = `HOLD-2026-${String(Number(countRes.rows[0].count) + 1).padStart(4, "0")}`
  const res = await query<LegalHold>(
    `INSERT INTO legal_holds (id, reference, name, description, status, created_by)
     VALUES ($1,$2,$3,$4,'active',$5) RETURNING *`,
    [id, ref, input.name, input.description, input.createdBy],
  )
  if (input.messageIds?.length) {
    for (const mid of input.messageIds) {
      await query(
        `INSERT INTO legal_hold_messages (hold_id, message_id, added_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
        [id, mid, input.createdBy],
      )
    }
  }
  await logAudit(input.createdBy, "hold.created", "legal_hold", id, `Opened ${ref}: ${input.name}`)
  return res.rows[0] as LegalHold
}

export async function releaseLegalHold(id: string, actor: string): Promise<void> {
  await query(
    `UPDATE legal_holds SET status = 'released', released_at = now(), released_by = $2
     WHERE id = $1 AND status = 'active'`,
    [id, actor],
  )
  await logAudit(actor, "hold.released", "legal_hold", id, `Legal hold released`)
}

export async function addMessageToHold(holdId: string, messageId: string, actor: string): Promise<void> {
  await query(
    `INSERT INTO legal_hold_messages (hold_id, message_id, added_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
    [holdId, messageId, actor],
  )
  await logAudit(actor, "hold.message_added", "legal_hold", holdId, `Placed message ${messageId} under hold`)
}

export async function removeMessageFromHold(holdId: string, messageId: string, actor: string): Promise<void> {
  await query(`DELETE FROM legal_hold_messages WHERE hold_id = $1 AND message_id = $2`, [holdId, messageId])
  await logAudit(actor, "hold.message_removed", "legal_hold", holdId, `Removed message ${messageId} from hold`)
}

export async function getHoldsForMessage(messageId: string): Promise<LegalHold[]> {
  const res = await query<LegalHold>(
    `SELECT lh.* FROM legal_holds lh
     JOIN legal_hold_messages lhm ON lhm.hold_id = lh.id
     WHERE lhm.message_id = $1 ORDER BY lh.created_at DESC`,
    [messageId],
  )
  return res.rows as LegalHold[]
}

// ============================================================
// Integrity verification (tamper-evidence)
// ============================================================

// Recompute the audit_log hash chain server-side and confirm it matches the
// stored row_hash/prev_hash. A break reveals an out-of-band insert/alter/delete.
export async function verifyAuditChain(actor?: string): Promise<{
  ok: boolean
  checked: number
  brokenAtId: number | null
}> {
  const res = await query<{ ok: boolean; recomputed: string; row_hash: string; id: string }>(
    `WITH chain AS (
       SELECT id, actor, action, entity_type, entity_id, detail, created_at, prev_hash, row_hash,
         encode(digest(
           coalesce(prev_hash,'') || '|' || coalesce(actor,'') || '|' || coalesce(action,'') || '|' ||
           coalesce(entity_type,'') || '|' || coalesce(entity_id,'') || '|' || coalesce(detail,'') || '|' ||
           coalesce(created_at::text,'') || '|' || id::text
         , 'sha256'), 'hex') AS recomputed,
         lag(row_hash) OVER (ORDER BY id) AS expected_prev
       FROM audit_log
     )
     SELECT id::text,
            row_hash,
            recomputed,
            (recomputed = row_hash AND coalesce(prev_hash,'') = coalesce(expected_prev,'')) AS ok
     FROM chain ORDER BY id`,
  )
  let brokenAtId: number | null = null
  for (const r of res.rows) {
    if (!r.ok) {
      brokenAtId = Number(r.id)
      break
    }
  }
  if (actor) {
    await logAudit(
      actor,
      "integrity.verified",
      "audit_log",
      null,
      brokenAtId === null ? `Audit chain intact (${res.rowCount} entries)` : `Audit chain BROKEN at id ${brokenAtId}`,
    )
  }
  return { ok: brokenAtId === null, checked: res.rowCount ?? 0, brokenAtId }
}

// Recompute a message's content_hash and compare to the stored value.
export async function verifyMessageHash(id: string): Promise<{ ok: boolean; found: boolean }> {
  const res = await query<{ ok: boolean }>(
    `SELECT (content_hash = messages_content_hash(messages.*)) AS ok FROM messages WHERE id = $1`,
    [id],
  )
  if (res.rowCount === 0) return { ok: false, found: false }
  return { ok: !!res.rows[0].ok, found: true }
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const [totals, buckets, reasons, volume] = await Promise.all([
    query<Record<string, string>>(`
      SELECT
        (SELECT count(*) FROM messages)::text AS total_messages,
        (SELECT count(*) FROM messages WHERE review_status = 'unreviewed')::text AS unreviewed,
        (SELECT count(*) FROM flags WHERE status = 'open')::text AS open_flags,
        (SELECT count(*) FROM messages WHERE ai_risk_score >= 60)::text AS high_risk,
        (SELECT count(*) FROM cases WHERE status <> 'closed')::text AS open_cases,
        (SELECT count(*) FROM audit_log WHERE action = 'review.updated' AND created_at >= now() - interval '1 day')::text AS reviewed_today
    `),
    query<{ band: string; count: string }>(`
      SELECT CASE
        WHEN ai_risk_score >= 80 THEN 'Critical'
        WHEN ai_risk_score >= 60 THEN 'High'
        WHEN ai_risk_score >= 35 THEN 'Medium'
        ELSE 'Low' END AS band,
        count(*)::text AS count
      FROM messages GROUP BY band
    `),
    query<{ reason: string; count: string }>(`
      SELECT reason, count(*)::text AS count FROM flags GROUP BY reason ORDER BY count DESC
    `),
    query<{ day: string; count: string }>(`
      SELECT to_char(date_trunc('day', sent_at), 'YYYY-MM-DD') AS day, count(*)::text AS count
      FROM messages WHERE sent_at >= now() - interval '30 days'
      GROUP BY day ORDER BY day ASC
    `),
  ])
  const t = totals.rows[0]
  return {
    totalMessages: Number(t.total_messages),
    unreviewed: Number(t.unreviewed),
    openFlags: Number(t.open_flags),
    highRisk: Number(t.high_risk),
    openCases: Number(t.open_cases),
    reviewedToday: Number(t.reviewed_today),
    riskBuckets: buckets.rows.map((r) => ({ band: r.band, count: Number(r.count) })),
    reasonBreakdown: reasons.rows.map((r) => ({ reason: r.reason, count: Number(r.count) })),
    volumeByDay: volume.rows.map((r) => ({ day: r.day, count: Number(r.count) })),
  }
}
