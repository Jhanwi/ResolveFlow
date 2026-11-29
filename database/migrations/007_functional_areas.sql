BEGIN;

CREATE TABLE IF NOT EXISTS functional_areas (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER NOT NULL
        REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT functional_areas_org_name_unique
        UNIQUE (organization_id, name)
);

INSERT INTO functional_areas (organization_id, name)
SELECT o.id, area.name
FROM organizations o
CROSS JOIN (
    VALUES
        ('Technical Support'),
        ('Account & Access'),
        ('Billing & Payments'),
        ('Product Support'),
        ('General Support')
) AS area(name)
ON CONFLICT (organization_id, name) DO NOTHING;

ALTER TABLE tickets
ADD COLUMN IF NOT EXISTS functional_area VARCHAR(100);

ALTER TABLE users
ALTER COLUMN functional_area TYPE VARCHAR(100);

ALTER TABLE users
DROP CONSTRAINT IF EXISTS users_functional_area_check;

CREATE INDEX IF NOT EXISTS idx_tickets_org_functional_area
ON tickets (organization_id, functional_area);

CREATE INDEX IF NOT EXISTS idx_functional_areas_org
ON functional_areas (organization_id);

COMMIT;
