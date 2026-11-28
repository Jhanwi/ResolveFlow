const pool = require("../config/db");

const createNotification = async (
  userId,
  message,
  ticketId = null,
  organizationId
) => {
  if (!userId || !message || !organizationId) {
    return;
  }

  await pool.query(
    `INSERT INTO notifications
     (user_id, message, ticket_id, organization_id)
     SELECT $1, $2, $3, $4
     WHERE EXISTS (
       SELECT 1
       FROM users
       WHERE id = $1
         AND organization_id = $4
     )`,
    [userId, message, ticketId, organizationId]
  );
};

const createNotifications = async (
  userIds,
  message,
  ticketId = null,
  organizationId
) => {
  for (const userId of userIds) {
    await createNotification(
      userId,
      message,
      ticketId,
      organizationId
    );
  }
};

module.exports = {
  createNotification,
  createNotifications
};
