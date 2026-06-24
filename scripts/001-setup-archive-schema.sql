-- Communications surveillance & archive schema
-- EU/UK financial compliance (MiFID II, FCA SYSC 10A, MAR)

-- ============================================================
-- messages: archived communications (email channel first)
-- ============================================================
CREATE TABLE IF NOT EXISTS messages (
  id              TEXT PRIMARY KEY,
  thread_id       TEXT NOT NULL,
  channel         VARCHAR(20) NOT NULL DEFAULT 'email'
                    CHECK (channel IN ('email', 'chat', 'sms', 'voice')),
  direction       VARCHAR(10) NOT NULL DEFAULT 'inbound'
                    CHECK (direction IN ('inbound', 'outbound', 'internal')),
  subject         TEXT,
  sender          TEXT NOT NULL,
  sender_name     TEXT,
  recipients      TEXT[] NOT NULL DEFAULT '{}',
  cc              TEXT[] NOT NULL DEFAULT '{}',
  sent_at         TIMESTAMPTZ NOT NULL,
  body_text       TEXT NOT NULL DEFAULT '',
  body_preview    TEXT NOT NULL DEFAULT '',
  language        VARCHAR(8) NOT NULL DEFAULT 'en',
  has_attachments BOOLEAN NOT NULL DEFAULT false,
  -- raw message file (.eml) stored in Vercel Blob
  blob_url        TEXT,
  blob_pathname   TEXT,
  -- supervisory review workflow
  review_status   VARCHAR(20) NOT NULL DEFAULT 'unreviewed'
                    CHECK (review_status IN ('unreviewed', 'in_review', 'cleared', 'escalated')),
  -- AI supervision scaffold (placeholder values for now)
  ai_risk_score   INT NOT NULL DEFAULT 0 CHECK (ai_risk_score BETWEEN 0 AND 100),
  ai_risk_labels  TEXT[] NOT NULL DEFAULT '{}',
  ai_rationale    TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_sent_at ON messages(sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(thread_id);
CREATE INDEX IF NOT EXISTS idx_messages_review_status ON messages(review_status);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender);
CREATE INDEX IF NOT EXISTS idx_messages_risk ON messages(ai_risk_score DESC);

-- Full-text search across subject + body + sender
CREATE INDEX IF NOT EXISTS idx_messages_fts ON messages
  USING GIN (to_tsvector('english',
    coalesce(subject,'') || ' ' || coalesce(body_text,'') || ' ' || coalesce(sender,'')));

-- ============================================================
-- attachments
-- ============================================================
CREATE TABLE IF NOT EXISTS attachments (
  id            TEXT PRIMARY KEY,
  message_id    TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  filename      TEXT NOT NULL,
  content_type  VARCHAR(120) NOT NULL DEFAULT 'application/octet-stream',
  size_bytes    INT NOT NULL DEFAULT 0,
  blob_url      TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_attachments_message ON attachments(message_id);

-- ============================================================
-- flags: manual supervisory flags raised on a message
-- ============================================================
CREATE TABLE IF NOT EXISTS flags (
  id          TEXT PRIMARY KEY,
  message_id  TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  reason      VARCHAR(40) NOT NULL
                CHECK (reason IN ('market_abuse','insider_dealing','collusion','mis_selling',
                                  'undisclosed_comms','off_channel','sentiment','other')),
  severity    VARCHAR(10) NOT NULL DEFAULT 'medium'
                CHECK (severity IN ('low','medium','high','critical')),
  note        TEXT,
  flagged_by  TEXT NOT NULL,
  status      VARCHAR(12) NOT NULL DEFAULT 'open'
                CHECK (status IN ('open','resolved','dismissed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_flags_message ON flags(message_id);
CREATE INDEX IF NOT EXISTS idx_flags_status ON flags(status);

-- ============================================================
-- cases: investigation workflow grouping flagged messages
-- ============================================================
CREATE TABLE IF NOT EXISTS cases (
  id          TEXT PRIMARY KEY,
  reference   TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  description TEXT,
  status      VARCHAR(16) NOT NULL DEFAULT 'open'
                CHECK (status IN ('open','investigating','escalated','closed')),
  priority    VARCHAR(10) NOT NULL DEFAULT 'medium'
                CHECK (priority IN ('low','medium','high','critical')),
  assignee    TEXT,
  created_by  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_cases_status ON cases(status);

-- ============================================================
-- case_messages: link messages to a case
-- ============================================================
CREATE TABLE IF NOT EXISTS case_messages (
  case_id     TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  message_id  TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  added_by    TEXT NOT NULL,
  added_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (case_id, message_id)
);
CREATE INDEX IF NOT EXISTS idx_case_messages_message ON case_messages(message_id);

-- ============================================================
-- audit_log: append-only record of every supervisory action
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_log (
  id          BIGSERIAL PRIMARY KEY,
  actor       TEXT NOT NULL,
  action      VARCHAR(40) NOT NULL,
  entity_type VARCHAR(20) NOT NULL,
  entity_id   TEXT,
  detail      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_log(entity_type, entity_id);
