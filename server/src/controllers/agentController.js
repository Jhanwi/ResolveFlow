const pool = require("../config/db");

const {
  createNotification
} = require("../services/notificationService");

const {
  sendAgentReplyEmail,
  sendTicketResolvedEmail,
  sendTicketEscalatedEmail
} = require("../services/emailService");

const getAgentTickets = async (req, res) => {
  try {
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
        u.name AS customer_name,
        u.email AS customer_email
       FROM tickets t
       JOIN users u
         ON t.customer_id = u.id
        AND u.organization_id = t.organization_id
       WHERE t.assigned_agent_id = $1
         AND t.organization_id = $2
       ORDER BY t.created_at DESC`,
      [req.user.id, req.user.organization_id]
    );

    res.json({
      tickets: result.rows
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to fetch assigned tickets"
    });
  }
};

const getAgentTicketDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const ticketResult = await pool.query(
      `SELECT
        t.*,
        customer.name AS customer_name,
        customer.email AS customer_email,
        customer.avatar_url AS customer_avatar_url,
        agent.name AS agent_name
       FROM tickets t
       JOIN users customer
         ON t.customer_id = customer.id
       LEFT JOIN users agent
         ON t.assigned_agent_id = agent.id
        AND agent.organization_id = t.organization_id
       WHERE t.id = $1
         AND t.organization_id = $2`,
      [id, req.user.organization_id]
    );

    if (ticketResult.rows.length === 0) {
      return res.status(404).json({
        message: "Ticket not found"
      });
    }

    const ticket = ticketResult.rows[0];

    if (ticket.assigned_agent_id !== req.user.id) {
      return res.status(403).json({
        message: "This ticket is not assigned to you"
      });
    }

    const messageResult = await pool.query(
      `SELECT
        tm.id,
        tm.message,
        tm.attachment_url,
        tm.created_at,
        u.name AS sender_name,
        u.role AS sender_role
       FROM ticket_messages tm
       JOIN users u
         ON tm.sender_id = u.id
        AND u.organization_id = tm.organization_id
       WHERE tm.ticket_id = $1
         AND tm.organization_id = $2
       ORDER BY tm.created_at ASC`,
      [id, req.user.organization_id]
    );

    res.json({
      ticket,
      messages: messageResult.rows
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to fetch ticket details"
    });
  }
};

const replyToTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body;

    if (
      (!message || !message.trim()) &&
      !req.file
    ) {
      return res.status(400).json({
        message:
          "Message or attachment is required"
      });
    }

    const ticketResult = await pool.query(
      `SELECT
        id,
        status,
        customer_id,
        subject
       FROM tickets
       WHERE id = $1
       AND assigned_agent_id = $2
       AND organization_id = $3`,
      [id, req.user.id, req.user.organization_id]
    );

    if (ticketResult.rows.length === 0) {
      return res.status(404).json({
        message:
          "Ticket not found or not assigned to you"
      });
    }

    const ticket = ticketResult.rows[0];

    let attachmentUrl = null;

    if (req.file) {
      attachmentUrl =
        `/uploads/${req.file.filename}`;
    }

    const messageText =
      message?.trim() ||
      "Attachment added";

    const result = await pool.query(
      `INSERT INTO ticket_messages
       (
         ticket_id,
         sender_id,
         message,
         attachment_url,
         organization_id
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING
         id,
         message,
         attachment_url,
         created_at`,
      [
        id,
        req.user.id,
        messageText,
        attachmentUrl,
        req.user.organization_id
      ]
    );

    await pool.query(
      `UPDATE tickets
       SET status = 'in_progress',
           resolved_at = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND organization_id = $2`,
      [id, req.user.organization_id]
    );

    await createNotification(
      ticket.customer_id,
      `Agent replied to ticket #${id}: ${ticket.subject}`,
      Number(id),
      req.user.organization_id
    );

    const customerResult = await pool.query(
      `SELECT email
       FROM users
       WHERE id = $1 AND organization_id = $2`,
      [ticket.customer_id, req.user.organization_id]
    );

    if (customerResult.rows.length > 0) {
      await sendAgentReplyEmail(
        customerResult.rows[0].email,
        ticket
      );
    }

    res.status(201).json({
      message: "Reply added successfully",
      reply: result.rows[0]
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to send reply"
    });
  }
};

const addInternalNote = async (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({
        message: "Note is required"
      });
    }

    const ticketResult = await pool.query(
      `SELECT id
       FROM tickets
       WHERE id = $1
       AND assigned_agent_id = $2
       AND organization_id = $3`,
      [id, req.user.id, req.user.organization_id]
    );

    if (ticketResult.rows.length === 0) {
      return res.status(404).json({
        message: "Ticket not found or not assigned to you"
      });
    }

    const result = await pool.query(
      `INSERT INTO ticket_messages
       (ticket_id, sender_id, message, organization_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, message, created_at`,
      [
        id,
        req.user.id,
        `[Internal Note] ${message.trim()}`,
        req.user.organization_id
      ]
    );

    res.status(201).json({
      message: "Internal note added",
      note: result.rows[0]
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to add internal note"
    });
  }
};

const updateTicketStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = [
      "open",
      "assigned",
      "in_progress",
      "waiting_for_customer",
      "resolved"
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid status"
      });
    }

    const result = await pool.query(
      `UPDATE tickets
       SET status = $1::varchar,
           resolved_at = CASE
             WHEN $1::varchar = 'resolved'::varchar THEN COALESCE(resolved_at, CURRENT_TIMESTAMP)
             ELSE NULL
           END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       AND assigned_agent_id = $3
       AND organization_id = $4
       RETURNING *`,
      [
        status,
        id,
        req.user.id,
        req.user.organization_id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Ticket not found or not assigned to you"
      });
    }

    const ticket = result.rows[0];

    if (status === "resolved") {
      await createNotification(
        ticket.customer_id,
        `Ticket #${id} has been resolved`,
        Number(id),
        req.user.organization_id
      );

      const customerResult = await pool.query(
        `SELECT email
         FROM users
         WHERE id = $1 AND organization_id = $2`,
        [ticket.customer_id, req.user.organization_id]
      );

      if (customerResult.rows.length > 0) {
        await sendTicketResolvedEmail(
          customerResult.rows[0].email,
          ticket
        );
      }
    }

    res.json({
      message: "Ticket status updated",
      ticket
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to update ticket status"
    });
  }
};

const updateTicketPriority = async (req, res) => {
  try {
    const { id } = req.params;
    const { priority } = req.body;

    const allowedPriorities = [
      "low",
      "medium",
      "high",
      "critical"
    ];

    if (!allowedPriorities.includes(priority)) {
      return res.status(400).json({
        message: "Invalid priority"
      });
    }

    const result = await pool.query(
      `UPDATE tickets
       SET priority = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       AND assigned_agent_id = $3
       AND organization_id = $4
       RETURNING *`,
      [
        priority,
        id,
        req.user.id,
        req.user.organization_id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Ticket not found or not assigned to you"
      });
    }

    res.json({
      message: "Ticket priority updated",
      ticket: result.rows[0]
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to update ticket priority"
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
        role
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

    const result = await pool.query(
      `UPDATE tickets
       SET assigned_agent_id = $1,
           status = 'assigned',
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

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Ticket not found"
      });
    }

    await createNotification(
      agentId,
      `Ticket #${id} has been assigned to you`,
      Number(id),
      req.user.organization_id
    );

    res.json({
      message: "Ticket assigned successfully",
      ticket: result.rows[0]
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to assign ticket"
    });
  }
};

const escalateTicket = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `UPDATE tickets
       SET priority = 'critical',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       AND assigned_agent_id = $2
       AND organization_id = $3
       RETURNING *`,
      [
        id,
        req.user.id,
        req.user.organization_id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Ticket not found or not assigned to you"
      });
    }

    const adminsResult = await pool.query(
      `SELECT
        id,
        email
       FROM users
       WHERE role = 'admin' AND organization_id = $1`,
      [req.user.organization_id]
    );

    for (const admin of adminsResult.rows) {
      await createNotification(
        admin.id,
        `Ticket #${id} has been escalated to critical priority`,
        Number(id),
        req.user.organization_id
      );

      await sendTicketEscalatedEmail(
        admin.email,
        result.rows[0]
      );
    }

    res.json({
      message: "Ticket escalated successfully",
      ticket: result.rows[0]
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to escalate ticket"
    });
  }
};

const getAgentFeedback = async (req, res) => {
  try {
    const organizationId = req.user.organization_id;

    const result = await pool.query(
      `SELECT
        r.id,
        r.rating,
        r.comment,
        r.created_at,
        t.id AS ticket_id,
        t.subject AS ticket_subject,
        customer.name AS customer_name,
        customer.email AS customer_email,
        customer.avatar_url AS customer_avatar_url,
        agent.name AS agent_name
       FROM reviews r
       JOIN tickets t
         ON t.id = r.ticket_id
        AND t.organization_id = r.organization_id
       JOIN users customer
         ON customer.id = r.customer_id
        AND customer.organization_id = r.organization_id
       LEFT JOIN users agent
         ON agent.id = t.assigned_agent_id
        AND agent.organization_id = t.organization_id
       WHERE r.organization_id = $1
       ORDER BY r.created_at DESC`,
      [organizationId]
    );

    const summaryResult = await pool.query(
      `SELECT
        COUNT(*)::INTEGER AS total_reviews,
        COALESCE(ROUND(AVG(rating)::NUMERIC, 1), 0) AS average_rating,
        COUNT(*) FILTER (WHERE rating >= 4)::INTEGER AS positive_reviews,
        COUNT(*) FILTER (WHERE rating <= 2)::INTEGER AS low_reviews
       FROM reviews
       WHERE organization_id = $1`,
      [organizationId]
    );

    res.json({
      feedback: result.rows,
      summary: summaryResult.rows[0]
    });
  } catch (error) {
    console.error("Get agent feedback error:", error);
    res.status(500).json({
      message: "Unable to fetch organization feedback"
    });
  }
};

module.exports = {
  getAgentTickets,
  getAgentFeedback,
  getAgentTicketDetails,
  replyToTicket,
  addInternalNote,
  updateTicketStatus,
  updateTicketPriority,
  assignTicket,
  escalateTicket
};