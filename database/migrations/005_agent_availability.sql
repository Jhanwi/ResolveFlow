ALTER TABLE users
ADD COLUMN IF NOT EXISTS availability VARCHAR(20) NOT NULL DEFAULT 'available';

ALTER TABLE users
ADD CONSTRAINT users_availability_check
CHECK (availability IN ('available', 'busy', 'offline'));

CREATE INDEX IF NOT EXISTS idx_users_org_agent_availability
ON users (organization_id, availability)
WHERE role = 'agent';
