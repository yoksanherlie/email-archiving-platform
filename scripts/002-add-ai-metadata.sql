-- AI supervision metadata: track when/how a message was scored by the model.
ALTER TABLE messages ADD COLUMN IF NOT EXISTS ai_analyzed_at TIMESTAMPTZ;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS ai_model TEXT;

-- Partial index to quickly find messages that have not yet been analyzed.
CREATE INDEX IF NOT EXISTS idx_messages_unanalyzed
  ON messages (created_at) WHERE ai_analyzed_at IS NULL;
