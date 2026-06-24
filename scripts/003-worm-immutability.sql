-- WORM (Write-Once-Read-Many) immutability + tamper-evidence
-- EU/UK financial compliance (MiFID II Art.16(7), FCA SYSC 10A, MAR):
-- the archive of record must be immutable and tamper-evident.
--
-- Scope:
--   messages   -- content columns immutable; DELETE blocked (workflow columns stay mutable)
--   attachments-- fully immutable (UPDATE + DELETE blocked)
--   audit_log  -- append-only enforced (UPDATE + DELETE blocked) + SHA-256 hash chain
--   flags / cases / case_messages -- supervisory workflow state, intentionally mutable
--
-- Apply manually (there is no migration runner), after 001/002.

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- provides digest()

-- ============================================================
-- Per-row content hash on messages (tamper-evidence)
-- ============================================================
ALTER TABLE messages ADD COLUMN IF NOT EXISTS content_hash TEXT;

-- Canonical concatenation of the protected *content* columns only.
-- Workflow columns (review_status, ai_*, retention_*) are deliberately
-- excluded so the hash stays valid for the life of the record.
CREATE OR REPLACE FUNCTION messages_content_hash(m messages) RETURNS TEXT AS $$
  SELECT encode(digest(
    coalesce(m.id,'')              || '|' ||
    coalesce(m.thread_id,'')       || '|' ||
    coalesce(m.channel,'')         || '|' ||
    coalesce(m.direction,'')       || '|' ||
    coalesce(m.subject,'')         || '|' ||
    coalesce(m.sender,'')          || '|' ||
    coalesce(m.sender_name,'')     || '|' ||
    coalesce(array_to_string(m.recipients,','),'') || '|' ||
    coalesce(array_to_string(m.cc,','),'')         || '|' ||
    coalesce(m.sent_at::text,'')   || '|' ||
    coalesce(m.body_text,'')       || '|' ||
    coalesce(m.body_preview,'')    || '|' ||
    coalesce(m.language,'')        || '|' ||
    coalesce(m.has_attachments::text,'') || '|' ||
    coalesce(m.blob_url,'')        || '|' ||
    coalesce(m.blob_pathname,'')   || '|' ||
    coalesce(m.created_at::text,'')
  , 'sha256'), 'hex');
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION messages_set_content_hash() RETURNS trigger AS $$
BEGIN
  NEW.content_hash := messages_content_hash(NEW);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_messages_content_hash ON messages;
CREATE TRIGGER trg_messages_content_hash
  BEFORE INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION messages_set_content_hash();

-- Backfill content_hash for rows inserted before this migration.
-- Done via a function that bypasses the soon-to-exist UPDATE guard would be
-- circular; instead we set it here BEFORE creating the guard trigger.
UPDATE messages SET content_hash = messages_content_hash(messages.*)
  WHERE content_hash IS NULL;

-- ============================================================
-- messages: block content mutation (blocklist) + block DELETE
-- ============================================================
CREATE OR REPLACE FUNCTION messages_worm_guard() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'WORM: messages are immutable and cannot be deleted (id=%)', OLD.id;
  END IF;

  -- UPDATE: reject if any protected content column changed.
  IF ( NEW.id              IS DISTINCT FROM OLD.id
    OR NEW.thread_id       IS DISTINCT FROM OLD.thread_id
    OR NEW.channel         IS DISTINCT FROM OLD.channel
    OR NEW.direction       IS DISTINCT FROM OLD.direction
    OR NEW.subject         IS DISTINCT FROM OLD.subject
    OR NEW.sender          IS DISTINCT FROM OLD.sender
    OR NEW.sender_name     IS DISTINCT FROM OLD.sender_name
    OR NEW.recipients      IS DISTINCT FROM OLD.recipients
    OR NEW.cc              IS DISTINCT FROM OLD.cc
    OR NEW.sent_at         IS DISTINCT FROM OLD.sent_at
    OR NEW.body_text       IS DISTINCT FROM OLD.body_text
    OR NEW.body_preview    IS DISTINCT FROM OLD.body_preview
    OR NEW.language        IS DISTINCT FROM OLD.language
    OR NEW.has_attachments IS DISTINCT FROM OLD.has_attachments
    OR NEW.blob_url        IS DISTINCT FROM OLD.blob_url
    OR NEW.blob_pathname   IS DISTINCT FROM OLD.blob_pathname
    OR NEW.created_at      IS DISTINCT FROM OLD.created_at
    OR NEW.content_hash    IS DISTINCT FROM OLD.content_hash ) THEN
    RAISE EXCEPTION 'WORM: message content is immutable (id=%); only workflow/retention columns may change', OLD.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_messages_worm_update ON messages;
CREATE TRIGGER trg_messages_worm_update
  BEFORE UPDATE ON messages
  FOR EACH ROW EXECUTE FUNCTION messages_worm_guard();

DROP TRIGGER IF EXISTS trg_messages_worm_delete ON messages;
CREATE TRIGGER trg_messages_worm_delete
  BEFORE DELETE ON messages
  FOR EACH ROW EXECUTE FUNCTION messages_worm_guard();

-- ============================================================
-- attachments: fully immutable
-- ============================================================
CREATE OR REPLACE FUNCTION attachments_worm_guard() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'WORM: attachments are immutable (op=%)', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_attachments_worm ON attachments;
CREATE TRIGGER trg_attachments_worm
  BEFORE UPDATE OR DELETE ON attachments
  FOR EACH ROW EXECUTE FUNCTION attachments_worm_guard();

-- ============================================================
-- audit_log: append-only + SHA-256 hash chain (tamper-evident)
-- Each row's row_hash chains the previous row's row_hash, so removing or
-- altering any entry breaks the chain (verified by verifyAuditChain()).
-- ============================================================
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS prev_hash TEXT;
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS row_hash  TEXT;

CREATE OR REPLACE FUNCTION audit_log_chain() RETURNS trigger AS $$
DECLARE
  last_hash TEXT;
BEGIN
  -- Serialize audit inserts so the chain has a deterministic order even
  -- under the connection pool. Arbitrary constant lock key.
  PERFORM pg_advisory_xact_lock(4827342001);
  SELECT row_hash INTO last_hash FROM audit_log ORDER BY id DESC LIMIT 1;
  NEW.prev_hash := coalesce(last_hash, '');
  NEW.row_hash  := encode(digest(
    NEW.prev_hash || '|' ||
    coalesce(NEW.actor,'')        || '|' ||
    coalesce(NEW.action,'')       || '|' ||
    coalesce(NEW.entity_type,'')  || '|' ||
    coalesce(NEW.entity_id,'')    || '|' ||
    coalesce(NEW.detail,'')       || '|' ||
    coalesce(NEW.created_at::text,'') || '|' ||
    NEW.id::text
  , 'sha256'), 'hex');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_log_chain ON audit_log;
CREATE TRIGGER trg_audit_log_chain
  BEFORE INSERT ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_chain();

-- Backfill the hash chain for rows that predate this migration (their
-- prev_hash/row_hash are NULL, which would otherwise read as a broken chain).
-- The append-only guard is dropped first so this UPDATE is permitted, and so
-- the whole script stays re-runnable. The digest formula MUST match
-- audit_log_chain() and verifyAuditChain() exactly.
DROP TRIGGER IF EXISTS trg_audit_log_worm ON audit_log;
WITH RECURSIVE ordered AS (
  SELECT id, actor, action, entity_type, entity_id, detail, created_at,
         row_number() OVER (ORDER BY id) AS rn
  FROM audit_log
),
chain AS (
  SELECT o.id, o.rn, ''::text AS prev_hash,
    encode(digest(
      '' || '|' || coalesce(o.actor,'') || '|' || coalesce(o.action,'') || '|' ||
      coalesce(o.entity_type,'') || '|' || coalesce(o.entity_id,'') || '|' ||
      coalesce(o.detail,'') || '|' || coalesce(o.created_at::text,'') || '|' || o.id::text
    , 'sha256'), 'hex') AS row_hash
  FROM ordered o WHERE o.rn = 1
  UNION ALL
  SELECT o.id, o.rn, c.row_hash AS prev_hash,
    encode(digest(
      c.row_hash || '|' || coalesce(o.actor,'') || '|' || coalesce(o.action,'') || '|' ||
      coalesce(o.entity_type,'') || '|' || coalesce(o.entity_id,'') || '|' ||
      coalesce(o.detail,'') || '|' || coalesce(o.created_at::text,'') || '|' || o.id::text
    , 'sha256'), 'hex') AS row_hash
  FROM ordered o JOIN chain c ON o.rn = c.rn + 1
)
UPDATE audit_log a SET prev_hash = chain.prev_hash, row_hash = chain.row_hash
FROM chain WHERE chain.id = a.id;

CREATE OR REPLACE FUNCTION audit_log_worm_guard() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'WORM: audit_log is append-only (op=%)', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_log_worm ON audit_log;
CREATE TRIGGER trg_audit_log_worm
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_worm_guard();

-- ============================================================
-- Production hardening (recommended; documented, optional for POC).
-- The trigger guards above fire for the table owner too, so they are the
-- primary enforcement. For defence-in-depth, run the app as a restricted
-- role that cannot DELETE and can only UPDATE workflow columns, and switch
-- PGUSER (lib/db.ts) to it. Triggers can be bypassed by a superuser that
-- sets session_replication_role='replica', so the app role must NOT be a
-- superuser in production.
-- ============================================================
-- CREATE ROLE worm_app LOGIN;
-- GRANT SELECT, INSERT ON messages, attachments, audit_log TO worm_app;
-- GRANT UPDATE (review_status, ai_risk_score, ai_risk_labels, ai_rationale,
--               ai_analyzed_at, ai_model, retention_status, retention_due_at,
--               disposed_at) ON messages TO worm_app;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON flags, cases, case_messages,
--       legal_holds, legal_hold_messages, retention_policies TO worm_app;
-- -- no DELETE granted on messages / attachments / audit_log
