ALTER TABLE users
ADD COLUMN IF NOT EXISTS functional_area VARCHAR(50);

UPDATE users
SET functional_area = 'General Support'
WHERE role = 'agent'
  AND functional_area IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_functional_area_check'
  ) THEN
    ALTER TABLE users
    ADD CONSTRAINT users_functional_area_check
    CHECK (
      functional_area IS NULL
      OR functional_area IN (
        'Technical Support',
        'Account & Access',
        'Billing & Payments',
        'Product Support',
        'General Support'
      )
    );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_org_agent_functional_area
ON users (organization_id, functional_area)
WHERE role = 'agent';
