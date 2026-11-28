BEGIN;

-- 1. Organisations
CREATE TABLE IF NOT EXISTS organizations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Create the workspace for all existing records
INSERT INTO organizations (name, slug)
VALUES ('Legacy Workspace', 'legacy-workspace')
ON CONFLICT (slug) DO NOTHING;

-- 3. Add organisation ownership columns
ALTER TABLE users ADD COLUMN IF NOT EXISTS organization_id INTEGER;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS organization_id INTEGER;
ALTER TABLE ticket_messages ADD COLUMN IF NOT EXISTS organization_id INTEGER;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS organization_id INTEGER;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS organization_id INTEGER;
ALTER TABLE sla_policies ADD COLUMN IF NOT EXISTS organization_id INTEGER;

-- 4. Backfill existing records
UPDATE users
SET organization_id = (
    SELECT id FROM organizations WHERE slug = 'legacy-workspace'
)
WHERE organization_id IS NULL;

UPDATE tickets
SET organization_id = (
    SELECT id FROM organizations WHERE slug = 'legacy-workspace'
)
WHERE organization_id IS NULL;

UPDATE ticket_messages
SET organization_id = (
    SELECT id FROM organizations WHERE slug = 'legacy-workspace'
)
WHERE organization_id IS NULL;

UPDATE reviews
SET organization_id = (
    SELECT id FROM organizations WHERE slug = 'legacy-workspace'
)
WHERE organization_id IS NULL;

UPDATE notifications
SET organization_id = (
    SELECT id FROM organizations WHERE slug = 'legacy-workspace'
)
WHERE organization_id IS NULL;

UPDATE sla_policies
SET organization_id = (
    SELECT id FROM organizations WHERE slug = 'legacy-workspace'
)
WHERE organization_id IS NULL;

-- 5. Make organisation ownership mandatory
ALTER TABLE users ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE tickets ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE ticket_messages ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE reviews ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE notifications ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE sla_policies ALTER COLUMN organization_id SET NOT NULL;

-- 6. Add organisation foreign keys safely
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_organization_id_fkey') THEN
        ALTER TABLE users ADD CONSTRAINT users_organization_id_fkey
        FOREIGN KEY (organization_id) REFERENCES organizations(id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tickets_organization_id_fkey') THEN
        ALTER TABLE tickets ADD CONSTRAINT tickets_organization_id_fkey
        FOREIGN KEY (organization_id) REFERENCES organizations(id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_messages_organization_id_fkey') THEN
        ALTER TABLE ticket_messages ADD CONSTRAINT ticket_messages_organization_id_fkey
        FOREIGN KEY (organization_id) REFERENCES organizations(id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_organization_id_fkey') THEN
        ALTER TABLE reviews ADD CONSTRAINT reviews_organization_id_fkey
        FOREIGN KEY (organization_id) REFERENCES organizations(id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_organization_id_fkey') THEN
        ALTER TABLE notifications ADD CONSTRAINT notifications_organization_id_fkey
        FOREIGN KEY (organization_id) REFERENCES organizations(id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sla_policies_organization_id_fkey') THEN
        ALTER TABLE sla_policies ADD CONSTRAINT sla_policies_organization_id_fkey
        FOREIGN KEY (organization_id) REFERENCES organizations(id);
    END IF;
END $$;

-- 7. Support the existing notification service
ALTER TABLE notifications
ADD COLUMN IF NOT EXISTS ticket_id INTEGER REFERENCES tickets(id) ON DELETE CASCADE;

-- 8. Allow the same SLA priority in different organisations
ALTER TABLE sla_policies
DROP CONSTRAINT IF EXISTS sla_policies_priority_key;

CREATE UNIQUE INDEX IF NOT EXISTS
idx_sla_policies_org_priority
ON sla_policies (organization_id, priority);

COMMIT;
