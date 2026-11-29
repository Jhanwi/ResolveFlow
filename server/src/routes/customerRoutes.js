const express = require("express");

const protect = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");
const upload = require("../middleware/uploadMiddleware");

const {
  createTicket,
  getMyTickets,
  getTicketDetails,
  addMessage,
  getFunctionalAreas
} = require("../controllers/ticketController");

const router = express.Router();

router.use(protect);
router.use(allowRoles("customer"));

router.get("/functional-areas", getFunctionalAreas);

router.post(
  "/tickets",
  upload.single("attachment"),
  createTicket
);

router.get(
  "/tickets",
  getMyTickets
);

router.get(
  "/tickets/:id",
  getTicketDetails
);

router.post(
  "/tickets/:id/messages",
  upload.single("attachment"),
  addMessage
);

module.exports = router;