const bcrypt = require("bcryptjs");
const pool = require("../config/db");
const { calculateSla } = require("../services/slaService");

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
      topSolversResult,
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
          u.avatar_url,
          COUNT(t.id) FILTER (
            WHERE t.status = 'resolved'
            AND t.resolved_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
          )::INTEGER AS resolved_tickets,
          COUNT(t.id)::INTEGER AS assigned_tickets,
          COUNT(t.id) FILTER (
            WHERE t.status IN ('resolved', 'closed')
          )::INTEGER AS total_resolved_tickets,
          CASE
            WHEN COUNT(t.id) = 0 THEN 0
            ELSE ROUND(
              COUNT(t.id) FILTER (
                WHERE t.status IN ('resolved', 'closed')
              ) * 100.0 / COUNT(t.id),
              1
            )
          END AS resolution_rate
         FROM users u
         LEFT JOIN tickets t
           ON t.assigned_agent_id = u.id
          AND t.organization_id = u.organization_id
         WHERE u.role = 'agent'
           AND u.organization_id = $1
         GROUP BY u.id, u.name, u.avatar_url
         HAVING COUNT(t.id) FILTER (
           WHERE t.status = 'resolved'
           AND t.resolved_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
         ) > 0
         ORDER BY resolved_tickets DESC, u.name ASC
         LIMIT 5`,
        [orgId]
      ),

      pool.query(
        `SELECT
          u.id,
          u.name,
          u.avatar_url,
          COUNT(t.id)::INTEGER AS resolved_tickets,
          COALESCE((
            SELECT ROUND(
              COUNT(*) FILTER (
                WHERE assigned.status IN ('resolved', 'closed')
              ) * 100.0 / NULLIF(COUNT(*), 0),
              1
            )
            FROM tickets assigned
            WHERE assigned.assigned_agent_id = u.id
              AND assigned.organization_id = u.organization_id
          ), 0) AS resolution_rate
         FROM users u
         JOIN tickets t
           ON t.assigned_agent_id = u.id
          AND t.organization_id = u.organization_id
          AND t.status = 'resolved'
          AND t.resolved_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
         WHERE u.role = 'agent'
           AND u.organization_id = $1
         GROUP BY u.id, u.name, u.avatar_url
         ORDER BY resolved_tickets DESC, u.name ASC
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
      topSolvers: topSolversResult.rows,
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
        t.functional_area,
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

const createAgent = async (req, res) => {
  try {
    const { name, email, password, functionalArea } = req.body;

    if (!name?.trim() || !email?.trim() || !password || !functionalArea) {
      return res.status(400).json({
        message: "Name, email, password and functional area are required"
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long"
      });
    }

    const areaResult = await pool.query(
      `SELECT id
       FROM functional_areas
       WHERE organization_id = $1
         AND name = $2`,
      [req.user.organization_id, functionalArea.trim()]
    );

    if (areaResult.rows.length === 0) {
      return res.status(400).json({
        message: "Please select a valid functional area"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [normalizedEmail]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        message: "An account with this email already exists"
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users
        (name, email, password_hash, role, organization_id, functional_area)
       VALUES ($1, $2, $3, 'agent', $4, $5)
       RETURNING id, name, email, role, organization_id,
                 functional_area, availability, created_at`,
      [
        name.trim(),
        normalizedEmail,
        passwordHash,
        req.user.organization_id,
        functionalArea
      ]
    );

    return res.status(201).json({
      message: "Support agent created successfully",
      agent: result.rows[0]
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        message: "An account with this email already exists"
      });
    }

    console.error("Create support agent error:", error);
    return res.status(500).json({
      message: "Unable to create support agent"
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
        u.avatar_url,
        u.availability,
        u.functional_area,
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
       GROUP BY u.id, u.name, u.email, u.avatar_url, u.availability, u.functional_area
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

const updateAgentAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { availability } = req.body;

    const allowedStatuses = ["available", "busy", "offline"];

    if (!allowedStatuses.includes(availability)) {
      return res.status(400).json({
        message: "Availability must be available, busy, or offline"
      });
    }

    const result = await pool.query(
      `UPDATE users
       SET availability = $1
       WHERE id = $2
         AND role = 'agent'
         AND organization_id = $3
       RETURNING id, name, email, availability`,
      [availability, id, req.user.organization_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Support agent not found"
      });
    }

    res.json({
      message: "Agent availability updated successfully",
      agent: result.rows[0]
    });
  } catch (error) {
    console.error("Update agent availability error:", error);
    res.status(500).json({
      message: "Unable to update agent availability"
    });
  }
};

const getCustomers = async (req, res) => {
  try {
    const organizationId = req.user.organization_id;

    const result = await pool.query(
      `SELECT
        c.id,
        c.name,
        c.email,
        c.avatar_url,
        c.created_at,

        ticket_stats.total_tickets,
        ticket_stats.open_tickets,
        ticket_stats.in_progress_tickets,
        ticket_stats.resolved_tickets,

        rating_stats.average_rating,
        rating_stats.review_count,

        COALESCE(agent_data.assigned_agents, '[]'::json) AS assigned_agents,
        COALESCE(ticket_data.tickets, '[]'::json) AS tickets

       FROM users c

       LEFT JOIN LATERAL (
         SELECT
           COUNT(*)::INTEGER AS total_tickets,
           COUNT(*) FILTER (
             WHERE t.status NOT IN ('resolved', 'closed')
           )::INTEGER AS open_tickets,
           COUNT(*) FILTER (
             WHERE t.status IN ('in_progress', 'waiting_for_customer')
           )::INTEGER AS in_progress_tickets,
           COUNT(*) FILTER (
             WHERE t.status IN ('resolved', 'closed')
           )::INTEGER AS resolved_tickets
         FROM tickets t
         WHERE t.customer_id = c.id
           AND t.organization_id = c.organization_id
       ) ticket_stats ON TRUE

       LEFT JOIN LATERAL (
         SELECT
           COALESCE(ROUND(AVG(r.rating)::NUMERIC, 1), 0) AS average_rating,
           COUNT(r.id)::INTEGER AS review_count
         FROM reviews r
         WHERE r.customer_id = c.id
           AND r.organization_id = c.organization_id
       ) rating_stats ON TRUE

       LEFT JOIN LATERAL (
         SELECT json_agg(
           json_build_object(
             'id', agents.id,
             'name', agents.name,
             'avatar_url', agents.avatar_url,
             'availability', agents.availability
           )
         ) AS assigned_agents
         FROM (
           SELECT DISTINCT
             a.id,
             a.name,
             a.avatar_url,
             a.availability
           FROM tickets t
           JOIN users a ON a.id = t.assigned_agent_id
             AND a.organization_id = t.organization_id
           WHERE t.customer_id = c.id
             AND t.organization_id = c.organization_id
         ) agents
       ) agent_data ON TRUE

       LEFT JOIN LATERAL (
         SELECT json_agg(
           json_build_object(
             'id', t.id,
             'subject', t.subject,
             'category', t.category,
             'priority', t.priority,
             'status', t.status,
             'created_at', t.created_at,
             'updated_at', t.updated_at,
             'resolved_at', t.resolved_at,
             'agent_id', a.id,
             'agent_name', a.name,
             'agent_avatar_url', a.avatar_url,
             'agent_availability', a.availability,
             'rating', r.rating,
             'review_comment', r.comment,
             'reviewed_at', r.created_at
           )
           ORDER BY t.created_at DESC
         ) AS tickets
         FROM tickets t
         LEFT JOIN users a ON a.id = t.assigned_agent_id
           AND a.organization_id = t.organization_id
         LEFT JOIN reviews r ON r.ticket_id = t.id
           AND r.organization_id = t.organization_id
         WHERE t.customer_id = c.id
           AND t.organization_id = c.organization_id
       ) ticket_data ON TRUE

       WHERE c.role = 'customer'
         AND c.organization_id = $1
       ORDER BY c.created_at DESC`,
      [organizationId]
    );

    const summaryResult = await pool.query(
      `SELECT
        COUNT(*)::INTEGER AS total_customers,

        COALESCE((
          SELECT COUNT(*)::INTEGER
          FROM tickets
          WHERE organization_id = $1
        ), 0) AS total_tickets,

        COALESCE((
          SELECT COUNT(*)::INTEGER
          FROM tickets
          WHERE organization_id = $1
            AND status IN ('resolved', 'closed')
        ), 0) AS resolved_tickets,

        COALESCE((
          SELECT ROUND(AVG(rating)::NUMERIC, 1)
          FROM reviews
          WHERE organization_id = $1
        ), 0) AS average_rating

       FROM users
       WHERE role = 'customer'
         AND organization_id = $1`,
      [organizationId]
    );

    res.json({
      customers: result.rows,
      summary: summaryResult.rows[0]
    });
  } catch (error) {
    console.error("Get customers error:", error);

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
        email,
        functional_area,
        availability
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
        status,
        functional_area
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

    const ticket = ticketResult.rows[0];
    const agent = agentResult.rows[0];

    if (agent.availability !== "available") {
      return res.status(409).json({
        message: "This agent is not currently available"
      });
    }

    if (
      !ticket.functional_area ||
      agent.functional_area !== ticket.functional_area
    ) {
      return res.status(409).json({
        message: "Agent functional area does not match this ticket"
      });
    }

    const result = await pool.query(
      `UPDATE tickets t
       SET
         assigned_agent_id = $1,
         status = CASE
           WHEN t.status = 'resolved'
           THEN t.status
           ELSE 'assigned'
         END,
         updated_at = CURRENT_TIMESTAMP
       WHERE t.id = $2
         AND t.organization_id = $3
         AND EXISTS (
           SELECT 1
           FROM users u
           WHERE u.id = $1
             AND u.role = 'agent'
             AND u.organization_id = $3
             AND u.availability = 'available'
             AND u.functional_area = t.functional_area
         )
       RETURNING t.*`,
      [
        agentId,
        id,
        req.user.organization_id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({
        message: "Agent is no longer eligible for this ticket. Refresh and try again."
      });
    }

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
        (
          SELECT MIN(tm.created_at)
          FROM ticket_messages tm
          JOIN users sender
            ON sender.id = tm.sender_id
           AND sender.organization_id = tm.organization_id
          WHERE tm.ticket_id = t.id
            AND tm.organization_id = t.organization_id
            AND sender.role = 'agent'
            AND tm.message NOT LIKE '[Internal Note]%'
        ) AS first_response_at,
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
       AND t.status NOT IN ('resolved', 'closed')
       AND (
         t.response_due_at IS NOT NULL
         OR t.resolution_due_at IS NOT NULL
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

const importSlaTickets = async (req, res) => {
  const client = await pool.connect();

  try {
    const { csvText } = req.body;
    const orgId = req.user.organization_id;

    if (typeof csvText !== "string" || !csvText.trim()) {
      return res.status(400).json({
        message: "Please provide CSV content"
      });
    }

    const parseCsv = (input) => {
      const rows = [];
      let row = [];
      let field = "";
      let quoted = false;

      for (let i = 0; i < input.length; i++) {
        const char = input[i];

        if (quoted) {
          if (char === '"' && input[i + 1] === '"') {
            field += '"';
            i++;
          } else if (char === '"') {
            quoted = false;
          } else {
            field += char;
          }
        } else if (char === '"') {
          quoted = true;
        } else if (char === ",") {
          row.push(field);
          field = "";
        } else if (char === "\n") {
          row.push(field.replace(/\r$/, ""));
          if (row.some(value => value.trim() !== "")) rows.push(row);
          row = [];
          field = "";
        } else {
          field += char;
        }
      }

      if (quoted) throw new Error("CSV contains an unclosed quoted field");

      row.push(field.replace(/\r$/, ""));
      if (row.some(value => value.trim() !== "")) rows.push(row);

      return rows;
    };

    const rows = parseCsv(csvText.replace(/^\uFEFF/, ""));

    if (rows.length < 2) {
      return res.status(400).json({
        message: "CSV must contain a header and at least one ticket row"
      });
    }

    const headers = rows[0].map(value => value.trim().toLowerCase());
    const requiredHeaders = [
      "customer_email",
      "subject",
      "description",
      "category",
      "functional_area",
      "priority"
    ];

    const missingHeaders = requiredHeaders.filter(
      header => !headers.includes(header)
    );

    if (missingHeaders.length) {
      return res.status(400).json({
        message: `Missing CSV columns: ${missingHeaders.join(", ")}`
      });
    }

    const index = Object.fromEntries(
      requiredHeaders.map(header => [header, headers.indexOf(header)])
    );

    const allowedPriorities = ["low", "medium", "high", "critical"];
    const errors = [];
    let imported = 0;

    await client.query("BEGIN");

    for (let i = 1; i < rows.length; i++) {
      const rowNumber = i + 1;
      const values = row.map(value => value.trim());
      const get = (key) => values[index[key]] || "";

      const customerEmail = get("customer_email").toLowerCase();
      const subject = get("subject");
      const description = get("description");
      const category = get("category");
      const functionalArea = get("functional_area");
      const priority = get("priority").toLowerCase();

      if (!customerEmail || !subject || !description || !functionalArea) {
        errors.push(`Row ${rowNumber}: Customer email, subject, description and functional area are required`);
        continue;
      }

      if (subject.length > 200 || (category && category.length > 50) || functionalArea.length > 100) {
        errors.push(`Row ${rowNumber}: Subject, category or functional area exceeds the allowed length`);
        continue;
      }

      if (!allowedPriorities.includes(priority)) {
        errors.push(`Row ${rowNumber}: Invalid priority "${priority}"`);
        continue;
      }

      const customerResult = await client.query(
        `SELECT id FROM users
         WHERE LOWER(email) = $1
           AND organization_id = $2
           AND role = 'customer'`,
        [customerEmail, orgId]
      );

      if (!customerResult.rows.length) {
        errors.push(`Row ${rowNumber}: Customer not found in this organization (${customerEmail})`);
        continue;
      }

      const areaResult = await client.query(
        `SELECT id FROM functional_areas
         WHERE LOWER(name) = LOWER($1)
           AND organization_id = $2`,
        [functionalArea, orgId]
      );

      if (!areaResult.rows.length) {
        errors.push(`Row ${rowNumber}: Functional area not found (${functionalArea})`);
        continue;
      }

      try {
        const { responseDueAt, resolutionDueAt } =
          await calculateSla(priority, orgId);

        await client.query(
          `INSERT INTO tickets (
            customer_id,
            subject,
            description,
            category,
            functional_area,
            priority,
            response_due_at,
            resolution_due_at,
            organization_id
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            customerResult.rows[0].id,
            subject,
            description,
            category || null,
            functionalArea,
            priority,
            responseDueAt,
            resolutionDueAt,
            orgId
          ]
        );

        imported++;
      } catch (error) {
        if (error.message === "SLA policy not found for this organization") {
          errors.push(`Row ${rowNumber}: No SLA policy configured for priority "${priority}"`);
        } else {
          throw error;
        }
      }
    }

    await client.query("COMMIT");

    return res.status(200).json({
      message: `Imported ${imported} ticket(s). ${errors.length} row(s) skipped.`,
      imported,
      skipped: errors.length,
      errors
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("CSV ticket import error:", error);

    return res.status(500).json({
      message: "Unable to import CSV tickets"
    });
  } finally {
    client.release();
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


const getFunctionalAreas = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, created_at
       FROM functional_areas
       WHERE organization_id = $1
       ORDER BY name ASC`,
      [req.user.organization_id]
    );

    res.json({ functionalAreas: result.rows });
  } catch (error) {
    console.error("Get functional areas error:", error);
    res.status(500).json({
      message: "Unable to fetch functional areas"
    });
  }
};

const createFunctionalArea = async (req, res) => {
  try {
    const name = req.body.name?.trim();

    if (!name) {
      return res.status(400).json({
        message: "Functional area name is required"
      });
    }

    if (name.length > 100) {
      return res.status(400).json({
        message: "Functional area name must be 100 characters or less"
      });
    }

    const result = await pool.query(
      `INSERT INTO functional_areas (organization_id, name)
       VALUES ($1, $2)
       RETURNING id, name, created_at`,
      [req.user.organization_id, name]
    );

    res.status(201).json({
      message: "Functional area created successfully",
      functionalArea: result.rows[0]
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        message: "This functional area already exists"
      });
    }

    console.error("Create functional area error:", error);
    res.status(500).json({
      message: "Unable to create functional area"
    });
  }
};

const updateFunctionalArea = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const name = req.body.name?.trim();
    const organizationId = req.user.organization_id;

    if (!name) {
      return res.status(400).json({
        message: "Functional area name is required"
      });
    }

    if (name.length > 100) {
      return res.status(400).json({
        message: "Functional area name must be 100 characters or less"
      });
    }

    await client.query("BEGIN");

    const existing = await client.query(
      `SELECT name
       FROM functional_areas
       WHERE id = $1 AND organization_id = $2
       FOR UPDATE`,
      [id, organizationId]
    );

    if (existing.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        message: "Functional area not found"
      });
    }

    const oldName = existing.rows[0].name;

    const result = await client.query(
      `UPDATE functional_areas
       SET name = $1
       WHERE id = $2 AND organization_id = $3
       RETURNING id, name, created_at`,
      [name, id, organizationId]
    );

    if (oldName !== name) {
      await client.query(
        `UPDATE users
         SET functional_area = $1
         WHERE organization_id = $2 AND functional_area = $3`,
        [name, organizationId, oldName]
      );

      await client.query(
        `UPDATE tickets
         SET functional_area = $1
         WHERE organization_id = $2 AND functional_area = $3`,
        [name, organizationId, oldName]
      );
    }

    await client.query("COMMIT");

    res.json({
      message: "Functional area updated successfully",
      functionalArea: result.rows[0]
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});

    if (error.code === "23505") {
      return res.status(409).json({
        message: "This functional area already exists"
      });
    }

    console.error("Update functional area error:", error);
    res.status(500).json({
      message: "Unable to update functional area"
    });
  } finally {
    client.release();
  }
};

const deleteFunctionalArea = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `DELETE FROM functional_areas fa
       WHERE fa.id = $1
         AND fa.organization_id = $2
         AND NOT EXISTS (
           SELECT 1
           FROM users u
           WHERE u.organization_id = fa.organization_id
             AND u.functional_area = fa.name
         )
         AND NOT EXISTS (
           SELECT 1
           FROM tickets t
           WHERE t.organization_id = fa.organization_id
             AND t.functional_area = fa.name
         )
       RETURNING id`,
      [id, req.user.organization_id]
    );

    if (result.rows.length === 0) {
      const areaResult = await pool.query(
        `SELECT name
         FROM functional_areas
         WHERE id = $1 AND organization_id = $2`,
        [id, req.user.organization_id]
      );

      if (areaResult.rows.length === 0) {
        return res.status(404).json({
          message: "Functional area not found"
        });
      }

      return res.status(409).json({
        message: "This area is in use by an agent or ticket and cannot be deleted"
      });
    }

    res.json({
      message: "Functional area deleted successfully"
    });
  } catch (error) {
    console.error("Delete functional area error:", error);
    res.status(500).json({
      message: "Unable to delete functional area"
    });
  }
};

module.exports = {
  getDashboard,
  getAllTickets,
  getAgents,
  createAgent,
  updateAgentAvailability,
  getCustomers,
  assignTicket,
  getSlaBreaches,
  importSlaTickets,
  getSlaPolicies,
  createSlaPolicy,
  updateSlaPolicy,
  getQaEvaluations,
  createQaEvaluation,
  getFunctionalAreas,
  createFunctionalArea,
  updateFunctionalArea,
  deleteFunctionalArea
};