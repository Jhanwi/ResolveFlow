const pool = require("../config/db");

const createReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment } = req.body;

    if (!rating) {
      return res.status(400).json({
        message: "Rating is required"
      });
    }

    const ratingNumber = Number(rating);

    if (
      ratingNumber < 1 ||
      ratingNumber > 5
    ) {
      return res.status(400).json({
        message: "Rating must be between 1 and 5"
      });
    }

    const ticketResult = await pool.query(
      `SELECT id, status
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

    if (ticket.status !== "resolved") {
      return res.status(400).json({
        message:
          "You can review a ticket only after it is resolved"
      });
    }

    const existingReview = await pool.query(
      `SELECT id
       FROM reviews
       WHERE ticket_id = $1
       AND organization_id = $2`,
      [id, req.user.organization_id]
    );

    if (existingReview.rows.length > 0) {
      return res.status(409).json({
        message: "This ticket has already been reviewed"
      });
    }

    const result = await pool.query(
      `INSERT INTO reviews
       (ticket_id, customer_id, rating, comment, organization_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        id,
        req.user.id,
        ratingNumber,
        comment?.trim() || null,
        req.user.organization_id
      ]
    );

    res.status(201).json({
      message: "Review submitted successfully",
      review: result.rows[0]
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to submit review"
    });
  }
};

const getTicketReview = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT
        id,
        ticket_id,
        rating,
        comment,
        created_at
       FROM reviews
       WHERE ticket_id = $1
       AND customer_id = $2
       AND organization_id = $3`,
      [id, req.user.id, req.user.organization_id]
    );

    if (result.rows.length === 0) {
      return res.json({
        review: null
      });
    }

    res.json({
      review: result.rows[0]
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to fetch review"
    });
  }
};


const getCustomerFeedback = async (req, res) => {
  try {
    const organizationId = req.user.organization_id;
    const customerId = req.user.id;

    const [
      myReviewsResult,
      communityResult,
      summaryResult,
      agentRatingsResult,
      areaRatingsResult
    ] = await Promise.all([
      pool.query(
        `SELECT
          r.id,
          r.ticket_id,
          r.rating,
          r.comment,
          r.created_at,
          t.subject AS ticket_subject,
          t.functional_area,
          agent.name AS agent_name,
          agent.avatar_url AS agent_avatar_url
         FROM reviews r
         JOIN tickets t
           ON t.id = r.ticket_id
          AND t.organization_id = r.organization_id
         LEFT JOIN users agent
           ON agent.id = t.assigned_agent_id
          AND agent.organization_id = t.organization_id
         WHERE r.customer_id = $1
           AND r.organization_id = $2
         ORDER BY r.created_at DESC`,
        [customerId, organizationId]
      ),

      pool.query(
        `SELECT
          r.id,
          r.rating,
          r.comment,
          r.created_at,
          t.functional_area,
          agent.name AS agent_name,
          agent.avatar_url AS agent_avatar_url
         FROM reviews r
         JOIN tickets t
           ON t.id = r.ticket_id
          AND t.organization_id = r.organization_id
         LEFT JOIN users agent
           ON agent.id = t.assigned_agent_id
          AND agent.organization_id = t.organization_id
         WHERE r.organization_id = $1
         ORDER BY r.created_at DESC
         LIMIT 100`,
        [organizationId]
      ),

      pool.query(
        `SELECT
          COUNT(*)::INTEGER AS total_reviews,
          COALESCE(ROUND(AVG(rating)::NUMERIC, 1), 0) AS average_rating,
          COUNT(*) FILTER (WHERE rating >= 4)::INTEGER AS positive_reviews
         FROM reviews
         WHERE organization_id = $1`,
        [organizationId]
      ),

      pool.query(
        `SELECT
          agent.id AS agent_id,
          agent.name AS agent_name,
          agent.avatar_url AS agent_avatar_url,
          COUNT(r.id)::INTEGER AS review_count,
          ROUND(AVG(r.rating)::NUMERIC, 1) AS average_rating,
          COUNT(r.id) FILTER (WHERE r.rating >= 4)::INTEGER AS positive_reviews
         FROM reviews r
         JOIN tickets t
           ON t.id = r.ticket_id
          AND t.organization_id = r.organization_id
         JOIN users agent
           ON agent.id = t.assigned_agent_id
          AND agent.organization_id = t.organization_id
         WHERE r.organization_id = $1
         GROUP BY agent.id, agent.name, agent.avatar_url
         ORDER BY AVG(r.rating) DESC, COUNT(r.id) DESC, agent.name`,
        [organizationId]
      ),

      pool.query(
        `SELECT
          t.functional_area,
          COUNT(r.id)::INTEGER AS review_count,
          ROUND(AVG(r.rating)::NUMERIC, 1) AS average_rating,
          COUNT(r.id) FILTER (WHERE r.rating >= 4)::INTEGER AS positive_reviews
         FROM reviews r
         JOIN tickets t
           ON t.id = r.ticket_id
          AND t.organization_id = r.organization_id
         WHERE r.organization_id = $1
           AND NULLIF(TRIM(t.functional_area), '') IS NOT NULL
         GROUP BY t.functional_area
         ORDER BY AVG(r.rating) DESC, COUNT(r.id) DESC, t.functional_area`,
        [organizationId]
      )
    ]);

    res.json({
      myReviews: myReviewsResult.rows,
      communityFeedback: communityResult.rows.map(review => ({
        ...review,
        reviewer: "Customer"
      })),
      summary: summaryResult.rows[0],
      agentRatings: agentRatingsResult.rows,
      areaRatings: areaRatingsResult.rows
    });
  } catch (error) {
    console.error("Customer feedback error:", error);

    res.status(500).json({
      message: "Unable to load customer feedback"
    });
  }
};

module.exports = {
  createReview,
  getTicketReview,
  getCustomerFeedback
};