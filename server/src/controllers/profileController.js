const bcrypt = require("bcryptjs");
const pool = require("../config/db");

const getProfile = async (req, res) => {
  try {
    const { id, organization_id, role } = req.user;

    const profileResult = await pool.query(
      `SELECT
         u.id, u.name, u.email, u.role, u.organization_id, u.avatar_url,
         u.created_at, o.name AS organization,
         o.slug AS organization_slug
       FROM users u
       JOIN organizations o ON o.id = u.organization_id
       WHERE u.id = $1 AND u.organization_id = $2`,
      [id, organization_id]
    );

    if (!profileResult.rows.length) {
      return res.status(404).json({ message: "Profile not found" });
    }

    let stats = {};
    let tickets = [];
    let reviews = [];
    let qaEvaluations = [];
    let activities = [];
    let agentPerformance = [];

    if (role === "customer") {
      const result = await pool.query(
        `SELECT
           COUNT(*)::INTEGER AS total_tickets,
           COUNT(*) FILTER (WHERE status = 'open')::INTEGER AS open_tickets,
           COUNT(*) FILTER (WHERE status IN ('in_progress', 'waiting_for_customer'))::INTEGER AS pending_tickets,
           COUNT(*) FILTER (WHERE status IN ('resolved', 'closed'))::INTEGER AS resolved_tickets,
           COUNT(*) FILTER (WHERE priority = 'critical')::INTEGER AS critical_tickets,
           COUNT(*) FILTER (WHERE priority = 'high')::INTEGER AS high_tickets,
           COUNT(*) FILTER (WHERE priority = 'medium')::INTEGER AS medium_tickets,
           COUNT(*) FILTER (WHERE priority = 'low')::INTEGER AS low_tickets
         FROM tickets WHERE customer_id = $1 AND organization_id = $2`,
        [id, organization_id]
      );
      stats = result.rows[0];

      const ticketResult = await pool.query(
        `SELECT t.id, t.subject, t.category, t.priority, t.status,
                t.created_at, t.updated_at, t.resolved_at,
                a.id AS agent_id, a.name AS agent_name,
                r.rating, r.comment AS review_comment, r.created_at AS reviewed_at
         FROM tickets t
         LEFT JOIN users a ON a.id = t.assigned_agent_id
         LEFT JOIN reviews r ON r.ticket_id = t.id AND r.organization_id = t.organization_id
         WHERE t.customer_id = $1 AND t.organization_id = $2
         ORDER BY t.created_at DESC LIMIT 100`,
        [id, organization_id]
      );
      tickets = ticketResult.rows;

      const reviewResult = await pool.query(
        `SELECT r.id, r.ticket_id, r.rating, r.comment, r.created_at,
                t.subject, a.name AS agent_name
         FROM reviews r
         JOIN tickets t ON t.id = r.ticket_id
         LEFT JOIN users a ON a.id = t.assigned_agent_id
         WHERE r.customer_id = $1 AND r.organization_id = $2
         ORDER BY r.created_at DESC LIMIT 50`,
        [id, organization_id]
      );
      reviews = reviewResult.rows;

      const activityResult = await pool.query(
        `SELECT * FROM (
           SELECT 'message' AS type, m.message AS description,
                  m.created_at, t.id AS ticket_id, t.subject
           FROM ticket_messages m
           JOIN tickets t ON t.id = m.ticket_id
           WHERE t.customer_id = $1 AND m.organization_id = $2
             AND m.message NOT LIKE '[Internal Note]%'
           UNION ALL
           SELECT 'notification' AS type, n.message AS description,
                  n.created_at, n.ticket_id, t.subject
           FROM notifications n
           LEFT JOIN tickets t ON t.id = n.ticket_id
           WHERE n.user_id = $1 AND n.organization_id = $2
         ) activity
         ORDER BY created_at DESC LIMIT 100`,
        [id, organization_id]
      );
      activities = activityResult.rows;
    } else if (role === "agent") {
      const result = await pool.query(
        `SELECT
           COUNT(*)::INTEGER AS assigned_tickets,
           COUNT(*) FILTER (WHERE status IN ('resolved', 'closed'))::INTEGER AS resolved_tickets,
           COUNT(*) FILTER (WHERE status = 'open')::INTEGER AS open_tickets,
           COUNT(*) FILTER (WHERE status IN ('in_progress', 'waiting_for_customer'))::INTEGER AS pending_tickets,
           COUNT(*) FILTER (
             WHERE status NOT IN ('resolved', 'closed')
               AND (response_due_at < CURRENT_TIMESTAMP OR resolution_due_at < CURRENT_TIMESTAMP)
           )::INTEGER AS overdue_tickets,
           COUNT(*) FILTER (WHERE priority = 'critical' AND status NOT IN ('resolved', 'closed'))::INTEGER AS critical_tickets,
           COUNT(*) FILTER (WHERE priority = 'high' AND status NOT IN ('resolved', 'closed'))::INTEGER AS high_tickets,
           COUNT(*) FILTER (WHERE priority = 'medium' AND status NOT IN ('resolved', 'closed'))::INTEGER AS medium_tickets,
           COUNT(*) FILTER (WHERE priority = 'low' AND status NOT IN ('resolved', 'closed'))::INTEGER AS low_tickets
         FROM tickets WHERE assigned_agent_id = $1 AND organization_id = $2`,
        [id, organization_id]
      );
      stats = result.rows[0];

      const ticketResult = await pool.query(
        `SELECT t.id, t.subject, t.category, t.priority, t.status,
                t.created_at, t.updated_at, t.resolved_at,
                c.name AS customer_name, c.email AS customer_email,
                r.rating, r.comment AS review_comment,
                q.score AS qa_score, q.feedback AS qa_feedback,
                q.evaluated_at AS qa_evaluated_at
         FROM tickets t
         LEFT JOIN users c ON c.id = t.customer_id
         LEFT JOIN reviews r ON r.ticket_id = t.id AND r.organization_id = t.organization_id
         LEFT JOIN qa_evaluations q ON q.ticket_id = t.id AND q.organization_id = t.organization_id
         WHERE t.assigned_agent_id = $1 AND t.organization_id = $2
         ORDER BY t.updated_at DESC LIMIT 100`,
        [id, organization_id]
      );
      tickets = ticketResult.rows;

      const reviewResult = await pool.query(
        `SELECT r.id, r.ticket_id, r.rating, r.comment, r.created_at,
                t.subject, c.name AS customer_name
         FROM reviews r
         JOIN tickets t ON t.id = r.ticket_id
         LEFT JOIN users c ON c.id = r.customer_id
         WHERE t.assigned_agent_id = $1 AND r.organization_id = $2
         ORDER BY r.created_at DESC LIMIT 50`,
        [id, organization_id]
      );
      reviews = reviewResult.rows;

      const qaResult = await pool.query(
        `SELECT q.id, q.ticket_id, q.score, q.feedback, q.evaluated_at,
                t.subject, e.name AS evaluator_name
         FROM qa_evaluations q
         JOIN tickets t ON t.id = q.ticket_id
         LEFT JOIN users e ON e.id = q.evaluator_id
         WHERE q.agent_id = $1 AND q.organization_id = $2
         ORDER BY q.evaluated_at DESC LIMIT 50`,
        [id, organization_id]
      );
      qaEvaluations = qaResult.rows;

      const ratingResult = await pool.query(
        `SELECT COUNT(*)::INTEGER AS review_count,
                ROUND(AVG(r.rating)::NUMERIC, 2) AS average_rating,
                COUNT(q.id)::INTEGER AS qa_count,
                ROUND(AVG(q.score)::NUMERIC, 1) AS average_qa_score
         FROM tickets t
         LEFT JOIN reviews r ON r.ticket_id = t.id AND r.organization_id = t.organization_id
         LEFT JOIN qa_evaluations q ON q.ticket_id = t.id AND q.organization_id = t.organization_id
         WHERE t.assigned_agent_id = $1 AND t.organization_id = $2`,
        [id, organization_id]
      );
      stats = { ...stats, ...ratingResult.rows[0] };

      const activityResult = await pool.query(
        `SELECT * FROM (
           SELECT 'message' AS type, m.message AS description,
                  m.created_at, t.id AS ticket_id, t.subject
           FROM ticket_messages m
           JOIN tickets t ON t.id = m.ticket_id
           WHERE t.assigned_agent_id = $1 AND m.organization_id = $2
           UNION ALL
           SELECT 'notification' AS type, n.message AS description,
                  n.created_at, n.ticket_id, t.subject
           FROM notifications n
           LEFT JOIN tickets t ON t.id = n.ticket_id
           WHERE n.user_id = $1 AND n.organization_id = $2
           UNION ALL
           SELECT 'qa' AS type, q.feedback AS description,
                  q.evaluated_at AS created_at, q.ticket_id, t.subject
           FROM qa_evaluations q
           JOIN tickets t ON t.id = q.ticket_id
           WHERE q.agent_id = $1 AND q.organization_id = $2
         ) activity
         ORDER BY created_at DESC LIMIT 100`,
        [id, organization_id]
      );
      activities = activityResult.rows;
    } else if (role === "admin") {
      const result = await pool.query(
        `SELECT
           (SELECT COUNT(*) FROM users WHERE organization_id = $1 AND role = 'customer')::INTEGER AS total_customers,
           (SELECT COUNT(*) FROM users WHERE organization_id = $1 AND role = 'agent')::INTEGER AS total_agents,
           COUNT(*)::INTEGER AS total_tickets,
           COUNT(*) FILTER (WHERE status IN ('resolved', 'closed'))::INTEGER AS resolved_tickets,
           COUNT(*) FILTER (WHERE status = 'open')::INTEGER AS open_tickets,
           COUNT(*) FILTER (WHERE status IN ('in_progress', 'waiting_for_customer'))::INTEGER AS pending_tickets,
           COUNT(*) FILTER (
             WHERE status NOT IN ('resolved', 'closed')
               AND (response_due_at < CURRENT_TIMESTAMP OR resolution_due_at < CURRENT_TIMESTAMP)
           )::INTEGER AS overdue_tickets,
           COUNT(*) FILTER (WHERE priority = 'critical' AND status NOT IN ('resolved', 'closed'))::INTEGER AS critical_tickets
         FROM tickets WHERE organization_id = $1`,
        [organization_id]
      );
      stats = result.rows[0];

      const ticketResult = await pool.query(
        `SELECT t.id, t.subject, t.priority, t.status, t.created_at, t.updated_at,
                c.name AS customer_name, a.name AS agent_name,
                r.rating, r.comment AS review_comment,
                q.score AS qa_score
         FROM tickets t
         LEFT JOIN users c ON c.id = t.customer_id
         LEFT JOIN users a ON a.id = t.assigned_agent_id
         LEFT JOIN reviews r ON r.ticket_id = t.id AND r.organization_id = t.organization_id
         LEFT JOIN qa_evaluations q ON q.ticket_id = t.id AND q.organization_id = t.organization_id
         WHERE t.organization_id = $1
         ORDER BY t.updated_at DESC LIMIT 100`,
        [organization_id]
      );
      tickets = ticketResult.rows;

      const reviewResult = await pool.query(
        `SELECT r.id, r.ticket_id, r.rating, r.comment, r.created_at,
                t.subject, c.name AS customer_name, a.name AS agent_name
         FROM reviews r
         JOIN tickets t ON t.id = r.ticket_id
         LEFT JOIN users c ON c.id = r.customer_id
         LEFT JOIN users a ON a.id = t.assigned_agent_id
         WHERE r.organization_id = $1
         ORDER BY r.created_at DESC LIMIT 100`,
        [organization_id]
      );
      reviews = reviewResult.rows;

      const qaResult = await pool.query(
        `SELECT q.id, q.ticket_id, q.score, q.feedback, q.evaluated_at,
                t.subject, a.name AS agent_name, e.name AS evaluator_name
         FROM qa_evaluations q
         JOIN tickets t ON t.id = q.ticket_id
         LEFT JOIN users a ON a.id = q.agent_id
         LEFT JOIN users e ON e.id = q.evaluator_id
         WHERE q.organization_id = $1
         ORDER BY q.evaluated_at DESC LIMIT 100`,
        [organization_id]
      );
      qaEvaluations = qaResult.rows;

      const performanceResult = await pool.query(
        `SELECT u.id, u.name,
                COUNT(t.id)::INTEGER AS assigned_tickets,
                COUNT(t.id) FILTER (WHERE t.status IN ('resolved', 'closed'))::INTEGER AS resolved_tickets,
                ROUND(AVG(r.rating)::NUMERIC, 2) AS average_rating,
                ROUND(AVG(q.score)::NUMERIC, 1) AS average_qa_score
         FROM users u
         LEFT JOIN tickets t ON t.assigned_agent_id = u.id AND t.organization_id = u.organization_id
         LEFT JOIN reviews r ON r.ticket_id = t.id AND r.organization_id = t.organization_id
         LEFT JOIN qa_evaluations q ON q.ticket_id = t.id AND q.organization_id = t.organization_id
         WHERE u.organization_id = $1 AND u.role = 'agent'
         GROUP BY u.id, u.name
         ORDER BY assigned_tickets DESC, u.name`,
        [organization_id]
      );
      agentPerformance = performanceResult.rows;

      const activityResult = await pool.query(
        `SELECT * FROM (
           SELECT 'message' AS type, m.message AS description,
                  m.created_at, t.id AS ticket_id, t.subject
           FROM ticket_messages m
           JOIN tickets t ON t.id = m.ticket_id
           WHERE m.organization_id = $1
           UNION ALL
           SELECT 'notification' AS type, n.message AS description,
                  n.created_at, n.ticket_id, t.subject
           FROM notifications n
           LEFT JOIN tickets t ON t.id = n.ticket_id
           WHERE n.organization_id = $1
           UNION ALL
           SELECT 'review' AS type, r.comment AS description,
                  r.created_at, r.ticket_id, t.subject
           FROM reviews r
           JOIN tickets t ON t.id = r.ticket_id
           WHERE r.organization_id = $1
           UNION ALL
           SELECT 'qa' AS type, q.feedback AS description,
                  q.evaluated_at AS created_at, q.ticket_id, t.subject
           FROM qa_evaluations q
           JOIN tickets t ON t.id = q.ticket_id
           WHERE q.organization_id = $1
         ) activity
         ORDER BY created_at DESC LIMIT 100`,
        [organization_id]
      );
      activities = activityResult.rows;
    }

    res.json({
      profile: profileResult.rows[0],
      stats,
      tickets,
      reviews,
      qaEvaluations,
      activities,
      agentPerformance
    });
  } catch (error) {
    console.error("Get profile error:", error);
    res.status(500).json({ message: "Unable to fetch profile" });
  }
};

const updateProfile = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();

    if (!name || !email) {
      return res.status(400).json({ message: "Name and email are required" });
    }

    if (name.length > 100 || email.length > 150) {
      return res.status(400).json({ message: "Name or email is too long" });
    }

    const emailCheck = await pool.query(
      `SELECT id FROM users WHERE email = $1 AND id <> $2`,
      [email, req.user.id]
    );

    if (emailCheck.rows.length) {
      return res.status(409).json({ message: "This email is already in use" });
    }

    const result = await pool.query(
      `UPDATE users
       SET name = $1, email = $2
       WHERE id = $3 AND organization_id = $4
       RETURNING id, name, email, role, organization_id, avatar_url, created_at`,
      [name, email, req.user.id, req.user.organization_id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ message: "Profile not found" });
    }

    res.json({ message: "Profile updated successfully", user: result.rows[0] });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({ message: "Unable to update profile" });
  }
};


const uploadAvatar = async (req, res) => {
  try {
    if (!req.file || !["image/png", "image/jpeg"].includes(req.file.mimetype)) {
      return res.status(400).json({ message: "Please upload a PNG or JPG image." });
    }

    const avatarUrl = `/uploads/${req.file.filename}`;
    const result = await pool.query(
      `UPDATE users SET avatar_url = $1
       WHERE id = $2 AND organization_id = $3
       RETURNING id, name, email, role, organization_id, avatar_url`,
      [avatarUrl, req.user.id, req.user.organization_id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ message: "Profile not found" });
    }

    res.json({ message: "Profile photo updated successfully", user: result.rows[0] });
  } catch (error) {
    console.error("Upload avatar error:", error);
    res.status(500).json({ message: "Unable to upload profile photo" });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Current and new passwords are required" });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({ message: "New password must be at least 8 characters" });
    }

    const result = await pool.query(
      `SELECT password_hash FROM users WHERE id = $1 AND organization_id = $2`,
      [req.user.id, req.user.organization_id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ message: "User not found" });
    }

    const matches = await bcrypt.compare(currentPassword, result.rows[0].password_hash);

    if (!matches) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await pool.query(
      `UPDATE users SET password_hash = $1 WHERE id = $2 AND organization_id = $3`,
      [passwordHash, req.user.id, req.user.organization_id]
    );

    res.json({ message: "Password changed successfully" });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({ message: "Unable to change password" });
  }
};

module.exports = { getProfile, updateProfile, uploadAvatar, changePassword };
