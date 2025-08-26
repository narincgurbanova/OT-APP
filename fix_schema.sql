ALTER TABLE IF EXISTS jobs     ADD COLUMN IF NOT EXISTS type TEXT;
ALTER TABLE IF EXISTS evidence ADD COLUMN IF NOT EXISTS kind TEXT;
UPDATE jobs     SET type = COALESCE(type, 'scheduled') WHERE type IS NULL;
UPDATE evidence SET kind = COALESCE(kind, 'system')    WHERE kind IS NULL;
CREATE INDEX IF NOT EXISTS idx_jobs_type     ON jobs(type);
CREATE INDEX IF NOT EXISTS idx_evidence_kind ON evidence(kind);
