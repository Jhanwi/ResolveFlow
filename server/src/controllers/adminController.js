const pool = require("../config/db");

const {
  createNotification
} = require("../services/notificationService");

const getDashboard = async (req, res) => {
  try {
    const orgId = req.user.organization_id;

    const [
      statsResult,
      volumeResult,
      statusResult,
      priorityResult,
      agentResult,
      slaResult,
      reviewResult,
      feedbackResult
    ] = await Promise.all([
      pool.query(
        `SELECT
          COUNT(*)::INTEGER AS total_tickets,
          COUNT(*) FILTER (
            WHERE status = 'open'
          )::INTEGER AS open_tickets,
          COUNT(*) FILTER (
            WHERE status IN ('in_progress', 'waiting_for_customer')
          )::INTEGER AS pending_tickets,
          COUNT(*) FILTER (
            WHERE status = 'resolved'
          )::INTEGER AS resolved_tickets,
          COUNT(*) FILTER (
            WHERE assigned_agent_id IS NULL
            AND status NOT IN ('resolved', 'closed')
          )::INTEGER AS unassigned_tickets,
          COUNT(*) FILTER (
            WHERE priority IN ('high', 'urgent', 'critical')
            AND status NOT IN ('resolved', 'closed')
          )::INTEGER AS high_priority_tickets
         FROM tickets
         WHERE organization_id = $1`,
        [orgId]
      ),

      pool.query(
        `SELECT
          DATE(created_at) AS date,
          COUNT(*)::INTEGER AS created,
          COUNT(*) FILTER (
            WHERE status IN ('resolved', 'closed')
          )::INTEGER AS resolved
         FROM tickets
         WHERE organization_id = $1
         AND created_at >= CURRENT_DATE - INTERVAL '29 days'
         GROUP BY DATE(created_at)
         ORDER BY date`,
        [orgId]
      ),

      pool.query(
        `SELECT status, COUNT(*)::INTEGER AS count
         FROM tickets
         WHERE organization_id = $1
         GROUP BY status
         ORDER BY count DESC`,
        [orgId]
      ),

      pool.query(
        `SELECT priority, COUNT(*)::INTEGER AS count
         FROM tickets
         WHERE organization_id = $1
         GROUP BY priority
         ORDER BY count DESC`,
        [orgId]
      ),

      pool.query(
        `SELECT
          u.id,
          u.name,
          COUNT(t.id)::INTEGER AS assigned_tickets,
          COUNT(t.id) FILTER (
            WHERE t.status IN ('resolved', 'closed')
          )::INTEGER AS resolved_tickets,
          COUNT(t.id) FILTER (
            WHERE t.status NOT IN ('resolved', 'closed')
          )::INTEGER AS pending_tickets
         FROM users u
         LEFT JOIN tickets t
           ON t.assigned_agent_id = u.id
          AND t.organization_id = u.organization_id
         WHERE u.role = 'agent'
         AND u.organization_id = $1
         GROUP BY u.id, u.name
         ORDER BY resolved_tickets DESC, assigned_tickets DESC
         LIMIT 5`,
        [orgId]
      ),

      pool.query(
        `SELECT
          COUNT(*) FILTER (
            WHERE status NOT IN ('resolved', 'closed')
            AND (
              response_due_at < CURRENT_TIMESTAMP
              OR resolution_due_at < CURRENT_TIMESTAMP
            )
          )::INTEGER AS overdue,
          COUNT(*) FILTER (
            WHERE status NOT IN ('resolved', 'closed')
            AND (
              (response_due_at BETWEEN CURRENT_TIMESTAMP
                AND CURRENT_TIMESTAMP + INTERVAL '24 hours')
              OR
              (resolution_due_at BETWEEN CURRENT_TIMESTAMP
                AND CURRENT_TIMESTAMP + INTERVAL '24 hours')
            )
          )::INTEGER AS approaching
         FROM tickets
         WHERE organization_id = $1`,
        [orgId]
      ),

      pool.query(
        `SELECT
          COUNT(*)::INTEGER AS review_count,
          COALESCE(ROUND(AVG(rating)::NUMERIC, 1), 0) AS average_rating
         FROM reviews
         WHERE organization_id = $1`,
        [orgId]
      ),

      pool.query(
        `SELECT
          r.id,
          r.rating,
          r.comment,
          r.created_at,
          u.name AS customer_name
         FROM reviews r
         JOIN users u
           ON u.id = r.customer_id
          AND u.organization_id = r.organization_id
         WHERE r.organization_id = $1
         ORDER BY r.created_at DESC
         LIMIT 4`,
        [orgId]
      )
    ]);

    const stats = statsResult.rows[0];
    const sla = slaResult.rows[0];
    const reviews = reviewResult.rows[0];

    res.json({
      stats: {
        totalTickets: Number(stats.total_tickets),
        openTickets: Number(stats.open_tickets),
        pendingTickets: Number(stats.pending_tickets),
        resolvedTickets: Number(stats.resolved_tickets),
        unassignedTickets: Number(stats.unassigned_tickets),
        highPriorityTickets: Number(stats.high_priority_tickets),
        slaOverdue: Number(sla.overdue),
        slaApproaching: Number(sla.approaching),
        averageRating: Number(reviews.average_rating),
        reviewCount: Number(reviews.review_count)
      },
      volumeData: volumeResult.rows,
      statusData: statusResult.rows,
      priorityData: priorityResult.rows,
      agentPerformance: agentResult.rows,
      slaWatch: sla,
      recentFeedback: feedbackResult.rows
    });
  } catch (error) {
    console.error("Dashboard error:", error);

    res.status(500).json({
      message: "Unable to load admin dashboard"
    });
  }
};

const getAllTickets = async (req, res) => {
  try {
    const {
      search = "",
      status = "",
      priority = "",
      agentId = "",
      queueFilter = ""
    } = req.query;

    const values = [req.user.organization_id];
    const conditions = ["t.organization_id = $1"];

    if (search.trim()) {
      values.push(`%${search.trim()}%`);

      conditions.push(
        `(t.subject ILIKE $${values.length}
          OR customer.name ILIKE $${values.length}
          OR customer.email ILIKE $${values.length})`
      );
    }

    if (status) {
      values.push(status);

      conditions.push(
        `t.status = $${values.length}`
      );
    }

    if (priority) {
      values.push(priority);

      conditions.push(
        `t.priority = $${values.length}`
      );
    }

    if (agentId) {
      values.push(agentId);

      conditions.push(
        `t.assigned_agent_id = $${values.length}`
      );
    }

    if (queueFilter === "open") {
      conditions.push("t.status = 'open'");
    } else if (queueFilter === "pending") {
      conditions.push("t.status IN ('in_progress', 'waiting_for_customer')");
    } else if (queueFilter === "unassigned") {
      conditions.push("t.assigned_agent_id IS NULL AND t.status NOT IN ('resolved', 'closed')");
    } else if (queueFilter === "high_priority") {
      conditions.push("t.priority IN ('high', 'urgent', 'critical') AND t.status NOT IN ('resolved', 'closed')");
    }

    const whereClause =
      conditions.length > 0
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

    const result = await pool.query(
      `SELECT
        t.id,
        t.subject,
        t.category,
        t.priority,
        t.status,
        t.response_due_at,
        t.resolution_due_at,
        t.created_at,
        t.updated_at,
        customer.id AS customer_id,
        customer.name AS customer_name,
        customer.email AS customer_email,
        agent.id AS agent_id,
        agent.name AS agent_name,
        agent.email AS agent_email
       FROM tickets t
       JOIN users customer
         ON t.customer_id = customer.id
        AND customer.organization_id = t.organization_id
       LEFT JOIN users agent
         ON t.assigned_agent_id = agent.id
        AND agent.organization_id = t.organization_id
       ${whereClause}
       ORDER BY t.created_at DESC`,
      values
    );

    res.json({
      tickets: result.rows
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to fetch tickets"
    });
  }
};

const getAgents = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        u.id,
        u.name,
        u.email,
        COUNT(t.id)::INTEGER AS assigned_tickets,
        COUNT(t.id) FILTER (
          WHERE t.status IN ('resolved', 'closed')
        )::INTEGER AS resolved_tickets,
        CASE
          WHEN COUNT(t.id) = 0 THEN 0
          ELSE ROUND(
            COUNT(t.id) FILTER (
              WHERE t.status IN ('resolved', 'closed')
            ) * 100.0 / COUNT(t.id)
          )::INTEGER
        END AS resolution_rate,
        COUNT(t.id) FILTER (
          WHERE t.status IN ('open', 'in_progress')
        )::INTEGER AS pending_tickets
       FROM users u
       LEFT JOIN tickets t
         ON t.assigned_agent_id = u.id
        AND t.organization_id = u.organization_id
       WHERE u.role = 'agent'
         AND u.organization_id = $1
       GROUP BY u.id, u.name, u.email
       ORDER BY u.name ASC`,
      [req.user.organization_id]
    );

    res.json({
      agents: result.rows
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to fetch agents"
    });
  }
};

const getCustomers = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        id,
        name,
        email,
        created_at
       FROM users
       WHERE role = 'customer'
         AND organization_id = $1
       ORDER BY created_at DESC`,
      [req.user.organization_id]
    );

    res.json({
      customers: result.rows
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to fetch customers"
    });
  }
};

const assignTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { agentId } = req.body;

    if (!agentId) {
      return res.status(400).json({
        message: "Agent ID is required"
      });
    }

    const agentResult = await pool.query(
      `SELECT
        id,
        name,
        email
       FROM users
       WHERE id = $1
       AND role = 'agent'
       AND organization_id = $2`,
      [agentId, req.user.organization_id]
    );

    if (agentResult.rows.length === 0) {
      return res.status(404).json({
        message: "Agent not found"
      });
    }

    const ticketResult = await pool.query(
      `SELECT
        id,
        subject,
        customer_id,
        assigned_agent_id,
        status
       FROM tickets
       WHERE id = $1
       AND organization_id = $2`,
      [id, req.user.organization_id]
    );

    if (ticketResult.rows.length === 0) {
      return res.status(404).json({
        message: "Ticket not found"
      });
    }

    const ticket =
      ticketResult.rows[0];

    const agent =
      agentResult.rows[0];

    const result = await pool.query(
      `UPDATE tickets
       SET
         assigned_agent_id = $1,
         status = CASE
           WHEN status = 'resolved'
           THEN status
           ELSE 'assigned'
         END,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       AND organization_id = $3
       RETURNING *`,
      [
        agentId,
        id,
        req.user.organization_id
      ]
    );

    await createNotification(
      agent.id,
      `Ticket #${id} has been assigned to you: ${ticket.subject}`,
      Number(id),
      req.user.organization_id
    );

    res.json({
      message: "Ticket assigned successfully",
      ticket: result.rows[0],
      agent: {
        id: agent.id,
        name: agent.name,
        email: agent.email
      }
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to assign ticket"
    });
  }
};

const getSlaBreaches = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        t.id,
        t.subject,
        t.priority,
        t.status,
        t.response_due_at,
        t.resolution_due_at,
        customer.name AS customer_name,
        agent.name AS agent_name
       FROM tickets t
       JOIN users customer
         ON t.customer_id = customer.id
        AND customer.organization_id = t.organization_id
       LEFT JOIN users agent
         ON t.assigned_agent_id = agent.id
        AND agent.organization_id = t.organization_id
       WHERE t.organization_id = $1
       AND t.status != 'resolved'
       AND (
         t.response_due_at < CURRENT_TIMESTAMP
         OR t.resolution_due_at < CURRENT_TIMESTAMP
       )
       ORDER BY t.created_at ASC`,
      [req.user.organization_id]
    );

    res.json({
      tickets: result.rows
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to fetch SLA breaches"
    });
  }
};

const getSlaPolicies = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        id,
        priority,
        response_minutes,
        resolution_minutes
       FROM sla_policies
       WHERE organization_id = $1
       ORDER BY
         CASE priority
           WHEN 'critical' THEN 1
           WHEN 'high' THEN 2
           WHEN 'medium' THEN 3
           WHEN 'low' THEN 4
         END`,
      [req.user.organization_id]
    );

    res.json({
      policies: result.rows
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to fetch SLA policies"
    });
  }
};

const createSlaPolicy = async (req, res) => {
  try {
    const {
      priority,
      responseMinutes,
      resolutionMinutes
    } = req.body;

    if (
      !priority ||
      !responseMinutes ||
      !resolutionMinutes
    ) {
      return res.status(400).json({
        message:
          "Priority, response time and resolution time are required"
      });
    }

    const result = await pool.query(
      `INSERT INTO sla_policies
       (
         priority,
         response_minutes,
         resolution_minutes,
         organization_id
       )
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        priority,
        responseMinutes,
        resolutionMinutes,
        req.user.organization_id
      ]
    );

    res.status(201).json({
      message: "SLA policy created",
      policy: result.rows[0]
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to create SLA policy"
    });
  }
};

const updateSlaPolicy = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      priority,
      responseMinutes,
      resolutionMinutes
    } = req.body;

    if (
      !priority ||
      !responseMinutes ||
      !resolutionMinutes
    ) {
      return res.status(400).json({
        message:
          "Priority, response time and resolution time are required"
      });
    }

    const result = await pool.query(
      `UPDATE sla_policies
       SET
         priority = $1,
         response_minutes = $2,
         resolution_minutes = $3
       WHERE id = $4
         AND organization_id = $5
       RETURNING *`,
      [
        priority,
        responseMinutes,
        resolutionMinutes,
        id,
        req.user.organization_id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "SLA policy not found"
      });
    }

    res.json({
      message: "SLA policy updated",
      policy: result.rows[0]
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to update SLA policy"
    });
  }
};


const getQaEvaluations = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         q.id,
         q.ticket_id,
         q.agent_id,
         q.score,
         q.feedback,
         q.evaluated_at,
         a.name AS agent_name,
         t.subject AS ticket_subject,
         e.name AS evaluator_name
       FROM qa_evaluations q
       JOIN users a
         ON a.id = q.agent_id
        AND a.organization_id = q.organization_id
       JOIN users e
         ON e.id = q.evaluator_id
        AND e.organization_id = q.organization_id
       JOIN tickets t
         ON t.id = q.ticket_id
        AND t.organization_id = q.organization_id
       WHERE q.organization_id = $1
         AND q.evaluated_at >= date_trunc('week', CURRENT_TIMESTAMP)
       ORDER BY q.evaluated_at DESC`,
      [req.user.organization_id]
    );

    const averageResult = await pool.query(
      `SELECT
         COUNT(*)::int AS evaluation_count,
         COALESCE(ROUND(AVG(score)), 0)::int AS average_score
       FROM qa_evaluations
       WHERE organization_id = $1
         AND evaluated_at >= date_trunc('week', CURRENT_TIMESTAMP)`,
      [req.user.organization_id]
    );

    res.json({
      evaluations: result.rows,
      summary: averageResult.rows[0]
    });
  } catch (error) {
    console.error("Get QA evaluations error:", error);
    res.status(500).json({
      message: "Unable to fetch QA evaluations"
    });
  }
};

const createQaEvaluation = async (req, res) => {
  try {
    const { ticketId, agentId, score, feedback } = req.body;
    const orgId = req.user.organization_id;

    if (
      !Number.isInteger(Number(ticketId)) ||
      !Number.isInteger(Number(agentId)) ||
      !Number.isInteger(Number(score)) ||
      Number(score) < 0 ||
      Number(score) > 100
    ) {
      return res.status(400).json({
        message: "Valid ticket, agent and score (0–100) are required"
      });
    }

    const ticketResult = await pool.query(
      `SELECT id, assigned_agent_id
       FROM tickets
       WHERE id = $1 AND organization_id = $2`,
      [ticketId, orgId]
    );

    if (ticketResult.rows.length === 0) {
      return res.status(404).json({
        message: "Ticket not found in your organisation"
      });
    }

    if (Number(ticketResult.rows[0].assigned_agent_id) !== Number(agentId)) {
      return res.status(400).json({
        message: "The selected agent must be assigned to this ticket"
      });
    }

    const agentResult = await pool.query(
      `SELECT id
       FROM users
       WHERE id = $1
         AND organization_id = $2
         AND role = 'agent'`,
      [agentId, orgId]
    );

    if (agentResult.rows.length === 0) {
      return res.status(400).json({
        message: "Agent not found in your organisation"
      });
    }

    const result = await pool.query(
      `INSERT INTO qa_evaluations
         (organization_id, ticket_id, agent_id, evaluator_id, score, feedback)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        orgId,
        ticketId,
        agentId,
        req.user.id,
        score,
        feedback || null
      ]
    );

    res.status(201).json({
      message: "QA evaluation saved",
      evaluation: result.rows[0]
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        message: "This ticket already has a QA evaluation"
      });
    }

    console.error("Create QA evaluation error:", error);
    res.status(500).json({
      message: "Unable to save QA evaluation"
    });
  }
};

module.exports = {
  getDashboard,
  getAllTickets,
  getAgents,
  getCustomers,
  assignTicket,
  getSlaBreaches,
  getSlaPolicies,
  createSlaPolicy,
  updateSlaPolicy,
  getQaEvaluations,
  createQaEvaluation
};