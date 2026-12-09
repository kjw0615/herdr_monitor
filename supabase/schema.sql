-- Supabase key-value store for herdr-monitor
CREATE TABLE IF NOT EXISTS monitor_kv (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_monitor_kv_key_prefix ON monitor_kv (key text_pattern_ops);
