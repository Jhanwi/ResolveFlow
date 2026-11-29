const pool = require("../config/db");

const {
  calculateSla
} = require("../services/slaService");

const {
  createNotification
} = require("../services/notificationService");

const {
  sendNewTicketEmail,
  sendAgentReplyEmail
} = require("../services/emailService");

const createTicket = async (req, res) => {
  try {
    const {
      subject,
      description,
      category,
      functional_area,
      priority = "medium"
    } = req.body;

    if (!subject || !description) {
      return res.status(400).json({
        message:
          "Subject and description are required"
      });
    }

    if (!functional_area?.trim()) {
      return res.status(400).json({
        message: "Please select a functional area"
      });
    }

    const areaResult = await pool.query(
      `SELECT id
       FROM functional_areas
       WHERE organization_id = $1
         AND name = $2`,
      [req.user.organization_id, functional_area.trim()]
    );

    if (areaResult.rows.length === 0) {
      return res.status(400).json({
        message: "Please select a valid functional area"
      });
    }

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

    const {
      responseDueAt,
      resolutionDueAt
    } = await calculateSla(priority, req.user.organization_id);

    const result = await pool.query(
      `INSERT INTO tickets
       (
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
       VALUES
       ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        req.user.id,
        subject.trim(),
        description.trim(),
        category || null,
        functional_area.trim(),
        priority,
        responseDueAt,
        resolutionDueAt,
        req.user.organization_id
      ]
    );

    const ticket = result.rows[0];

    if (req.file) {
      const attachmentUrl =
        `/uploads/${req.file.filename}`;

      await pool.query(
        `INSERT INTO ticket_messages
         (ticket_id, sender_id, message, attachment_url, organization_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          ticket.id,
          req.user.id,
          "Attachment added with ticket",
          attachmentUrl,
          req.user.organization_id
        ]
      );
    }

    const agentsResult = await pool.query(
      `SELECT
        id,
        email
       FROM users
       WHERE role IN ('agent', 'admin')
         AND organization_id = $1`,
      [req.user.organization_id]
    );

    for (const user of agentsResult.rows) {
      await createNotification(
        user.id,
        `New ticket #${ticket.id} was created: ${ticket.subject}`,
        ticket.id,
        req.user.organization_id
      );

      await sendNewTicketEmail(
        user.email,
        ticket
      );
    }

    res.status(201).json({
      message: "Ticket created successfully",
      ticket
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to create ticket"
    });
  }
};

const getMyTickets = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        id,
        subject,
        category,
        priority,
        status,
        response_due_at,
        resolution_due_at,
        created_at,
        updated_at
       FROM tickets
       WHERE customer_id = $1
         AND organization_id = $2
       ORDER BY created_at DESC`,
      [req.user.id, req.user.organization_id]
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

const getTicketDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const ticketResult = await pool.query(
      `SELECT
        t.*,
        u.name AS customer_name,
        u.email AS customer_email
       FROM tickets t
       JOIN users u
         ON t.customer_id = u.id
        AND u.organization_id = t.organization_id
       WHERE t.id = $1
         AND t.customer_id = $2
         AND t.organization_id = $3`,
      [id, req.user.id, req.user.organization_id]
    );

    if (ticketResult.rows.length === 0) {
      return res.status(404).json({
        message: "Ticket not found"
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
       WHERE tm.ticket_id = $1
         AND tm.organization_id = $2
       ORDER BY tm.created_at ASC`,
      [id, req.user.organization_id]
    );

    res.json({
      ticket: ticketResult.rows[0],
      messages: messageResult.rows
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message:
        "Unable to fetch ticket details"
    });
  }
};

const addMessage = async (req, res) => {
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
        assigned_agent_id,
        subject
       FROM tickets
       WHERE id = $1
         AND customer_id = $2
         AND organization_id = $3`,
      [id, req.user.id, req.user.organization_id]
    );

    if (ticketResult.rows.length === 0) {
      return res.status(404).json({
        message: "Ticket not found"
      });
    }

    const ticket = ticketResult.rows[0];

    if (ticket.status === "resolved") {
      return res.status(400).json({
        message:
          "You cannot reply to a resolved ticket"
      });
    }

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

    if (ticket.assigned_agent_id) {
      await createNotification(
        ticket.assigned_agent_id,
        `Customer replied to ticket #${id}: ${ticket.subject}`,
        Number(id),
        req.user.organization_id
      );

      const agentResult = await pool.query(
        `SELECT email
         FROM users
         WHERE id = $1
           AND organization_id = $2`,
        [ticket.assigned_agent_id, req.user.organization_id]
      );

      if (agentResult.rows.length > 0) {
        await sendAgentReplyEmail(
          agentResult.rows[0].email,
          ticket
        );
      }
    }

    await pool.query(
      `UPDATE tickets
       SET status = 'waiting_for_customer',
           resolved_at = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
         AND organization_id = $2`,
      [id, req.user.organization_id]
    );

    res.status(201).json({
      message: "Message added successfully",
      ticketMessage: result.rows[0]
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to add message"
    });
  }
};

const getFunctionalAreas = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name
       FROM functional_areas
       WHERE organization_id = $1
       ORDER BY name ASC`,
      [req.user.organization_id]
    );

    res.json({
      functionalAreas: result.rows
    });
  } catch (error) {
    console.error("Get customer functional areas error:", error);
    res.status(500).json({
      message: "Unable to fetch functional areas"
    });
  }
};

module.exports = {
  createTicket,
  getMyTickets,
  getTicketDetails,
  addMessage,
  getFunctionalAreas
};