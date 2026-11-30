const express = require("express");

const protect = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");

const {
  getDashboard,
  getAllTickets,
  getAgents,
  createAgent,
  getFunctionalAreas,
  createFunctionalArea,
  updateFunctionalArea,
  deleteFunctionalArea,
  updateAgentAvailability,
  getCustomers,
  assignTicket,
  getSlaBreaches,
  importSlaTickets,
  getSlaPolicies,
  createSlaPolicy,
  updateSlaPolicy,
  getQaEvaluations,
  createQaEvaluation
} = require("../controllers/adminController");

const router = express.Router();

router.use(protect);
router.use(allowRoles("admin"));

router.get("/qa", getQaEvaluations);
router.post("/qa", createQaEvaluation);

router.get(
  "/dashboard",
  getDashboard
);

router.get(
  "/tickets",
  getAllTickets
);

router.get(
  "/agents",
  getAgents
);

router.post(
  "/agents",
  createAgent
);

router.get(
  "/functional-areas",
  getFunctionalAreas
);

router.post(
  "/functional-areas",
  createFunctionalArea
);

router.patch(
  "/functional-areas/:id",
  updateFunctionalArea
);

router.delete(
  "/functional-areas/:id",
  deleteFunctionalArea
);

router.patch(
  "/agents/:id/availability",
  updateAgentAvailability
);

router.get(
  "/customers",
  getCustomers
);

router.patch(
  "/tickets/:id/assign",
  assignTicket
);

router.get(
  "/sla/breaches",
  getSlaBreaches
);

router.post(
  "/sla/import",
  importSlaTickets
);

router.get(
  "/sla",
  getSlaPolicies
);

router.post(
  "/sla",
  createSlaPolicy
);

router.patch(
  "/sla/:id",
  updateSlaPolicy
);

module.exports = router;