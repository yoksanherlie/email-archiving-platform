-- Retention policies + legal hold
-- MiFID II requires communications be retained >= 5 years (FCA permits up to 7);
-- records must also be disposable afterward (GDPR), unless under legal hold.
--
-- POC scope: retention disposal is "mark expired only" (no physical deletion).
-- The schema reserves 'destroyed' / disposed_at so an approval + purge workflow
-- can be added later without further migration.
--
-- Apply manually after 003.

-- ============================================================
-- retention_policies: configurable retention windows by channel
-- channel = NULL is the catch-all default; a per-channel row overrides it.
-- ============================================================
CREATE TABLE IF NOT EXISTS retention_policies (
  id               TEXT PRIMARY KEY,
  channel          VARCHAR(20)
                     CHECK (channel IS NULL OR channel IN ('email','chat','sms','voice')),
  retention_months INT NOT NULL DEFAULT 72 CHECK (retention_months > 0),
  description      TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Only one policy per channel (and one NULL/default row).
CREATE UNIQUE INDEX IF NOT EXISTS idx_retention_policies_channel
  ON retention_policies (coalesce(channel, '*'));

INSERT INTO retention_policies (id, channel, retention_months, description)
  VALUES ('default', NULL, 72, 'Default retention: 6 years (MiFID II min 5y, FCA up to 7y)')
  ON CONFLICT DO NOTHING;

-- ============================================================
-- messages: retention lifecycle columns (workflow columns -- mutable under WORM)
-- ============================================================
ALTER TABLE messages ADD COLUMN IF NOT EXISTS retention_due_at TIMESTAMPTZ;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS retention_status VARCHAR(12) NOT NULL DEFAULT 'active'
  CHECK (retention_status IN ('active','expired','destroyed'));
ALTER TABLE messages ADD COLUMN IF NOT EXISTS disposed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_messages_retention
  ON messages (retention_due_at, retention_status);

-- ============================================================
-- legal_holds: investigation/litigation holds that suspend disposal
-- ============================================================
CREATE TABLE IF NOT EXISTS legal_holds (
  id          TEXT PRIMARY KEY,
  reference   TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  description TEXT,
  status      VARCHAR(10) NOT NULL DEFAULT 'active'
                CHECK (status IN ('active','released')),
  created_by  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  released_at TIMESTAMPTZ,
  released_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_legal_holds_status ON legal_holds(status);

-- legal_hold_messages: many-to-many. A message is "on hold" if ANY active
-- hold covers it. Membership is deliberately NOT cascade-deleted from
-- messages (messages are never deleted under WORM).
CREATE TABLE IF NOT EXISTS legal_hold_messages (
  hold_id     TEXT NOT NULL REFERENCES legal_holds(id) ON DELETE CASCADE,
  message_id  TEXT NOT NULL REFERENCES messages(id),
  added_by    TEXT NOT NULL,
  added_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (hold_id, message_id)
);
CREATE INDEX IF NOT EXISTS idx_lhm_message ON legal_hold_messages(message_id);

-- ============================================================
-- Backfill retention_due_at for existing rows using the effective policy.
-- Touches only a workflow column, so the WORM update guard permits it.
-- ============================================================
UPDATE messages m
SET retention_due_at = m.sent_at + (
  coalesce(
    (SELECT rp.retention_months FROM retention_policies rp WHERE rp.channel = m.channel),
    (SELECT rp.retention_months FROM retention_policies rp WHERE rp.channel IS NULL),
    72
  ) || ' months')::interval
WHERE m.retention_due_at IS NULL;
