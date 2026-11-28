CREATE TABLE IF NOT EXISTS qa_evaluations (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER NOT NULL REFERENCES organizations(id),
    ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    agent_id INTEGER NOT NULL REFERENCES users(id),
    evaluator_id INTEGER NOT NULL REFERENCES users(id),
    score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
    feedback TEXT,
    evaluated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (ticket_id)
);

CREATE INDEX IF NOT EXISTS idx_qa_evaluations_org_date
ON qa_evaluations (organization_id, evaluated_at DESC);

CREATE INDEX IF NOT EXISTS idx_qa_evaluations_agent
ON qa_evaluations (organization_id, agent_id, evaluated_at DESC);
