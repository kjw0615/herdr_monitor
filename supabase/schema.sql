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

-- Keep only the deleted identity so a running bridge cannot republish the project.
CREATE TABLE IF NOT EXISTS public.monitor_deleted_projects (
  slug TEXT NOT NULL,
  project_key TEXT NOT NULL,
  PRIMARY KEY (slug, project_key)
);
ALTER TABLE public.monitor_deleted_projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.monitor_deleted_projects FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.monitor_deleted_projects TO service_role;

CREATE OR REPLACE FUNCTION public.delete_monitor_project(project_slug TEXT, expected_key TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  prefix TEXT := 'projects/' || project_slug || '/';
  current_key TEXT;
BEGIN
  IF project_slug IS NULL OR project_slug !~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,59}$'
    OR expected_key IS NULL OR length(expected_key) NOT BETWEEN 1 AND 100 THEN
    RETURN 'mismatch';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(prefix, 0));
  SELECT value #>> '{project,key}' INTO current_key
  FROM public.monitor_kv WHERE key = prefix || 'snapshot';

  IF NOT FOUND THEN
    IF EXISTS (SELECT 1 FROM public.monitor_deleted_projects
               WHERE slug = project_slug AND project_key = expected_key) THEN
      RETURN 'deleted';
    END IF;
    RETURN 'missing';
  END IF;
  IF current_key IS DISTINCT FROM expected_key THEN
    RETURN 'mismatch';
  END IF;

  INSERT INTO public.monitor_deleted_projects (slug, project_key)
  VALUES (project_slug, expected_key) ON CONFLICT DO NOTHING;
  DELETE FROM public.monitor_kv WHERE pg_catalog.starts_with(key, prefix);
  RETURN 'deleted';
END;
$$;
REVOKE ALL ON FUNCTION public.delete_monitor_project(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_monitor_project(TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.guard_deleted_monitor_project()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  project_slug TEXT := split_part(NEW.key, '/', 2);
  prefix TEXT := 'projects/' || project_slug || '/';
BEGIN
  IF NOT pg_catalog.starts_with(NEW.key, prefix) THEN
    RETURN NEW;
  END IF;

  -- Serialize project writes with deletion, including syncs already in progress.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(prefix, 0));
  IF NEW.key = prefix || 'snapshot' THEN
    IF EXISTS (SELECT 1 FROM public.monitor_deleted_projects
               WHERE slug = project_slug AND project_key = NEW.value #>> '{project,key}') THEN
      RAISE EXCEPTION 'Monitor project was deleted' USING ERRCODE = 'PT410';
    END IF;
  ELSIF EXISTS (SELECT 1 FROM public.monitor_deleted_projects WHERE slug = project_slug)
    AND NOT EXISTS (SELECT 1 FROM public.monitor_kv WHERE key = prefix || 'snapshot') THEN
    RAISE EXCEPTION 'Monitor project was deleted' USING ERRCODE = 'PT410';
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_deleted_monitor_project() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guard_deleted_monitor_project() TO service_role;

DROP TRIGGER IF EXISTS guard_deleted_monitor_project ON public.monitor_kv;
CREATE TRIGGER guard_deleted_monitor_project
BEFORE INSERT OR UPDATE ON public.monitor_kv
FOR EACH ROW EXECUTE FUNCTION public.guard_deleted_monitor_project();
