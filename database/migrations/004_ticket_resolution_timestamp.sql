ALTER TABLE tickets
ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_tickets_org_resolved_at
ON tickets (organization_id, resolved_at)
WHERE resolved_at IS NOT NULL;
