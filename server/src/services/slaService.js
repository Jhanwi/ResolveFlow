const pool = require("../config/db");

const calculateSla = async (priority, organizationId) => {
  if (!organizationId) {
    throw new Error("Organization context is required for SLA lookup");
  }

  const result = await pool.query(
    `SELECT response_minutes, resolution_minutes
     FROM sla_policies
     WHERE priority = $1
       AND organization_id = $2`,
    [priority, organizationId]
  );

  if (result.rows.length === 0) {
    throw new Error("SLA policy not found for this organization");
  }

  const policy = result.rows[0];

  const responseDueAt = new Date(
    Date.now() + policy.response_minutes * 60 * 1000
  );

  const resolutionDueAt = new Date(
    Date.now() + policy.resolution_minutes * 60 * 1000
  );

  return {
    responseDueAt,
    resolutionDueAt
  };
};

module.exports = {
  calculateSla
};
