-- Supabase key-value store for herdr-monitor
CREATE TABLE IF NOT EXISTS monitor_kv (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_monitor_kv_key_prefix ON monitor_kv (key text_pattern_ops);

-- This store contains project document bodies and is accessed by the server only.
ALTER TABLE public.monitor_kv ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.monitor_kv FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.monitor_kv TO service_role;
