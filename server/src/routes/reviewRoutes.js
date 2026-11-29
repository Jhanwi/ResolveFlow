const express = require("express");

const protect = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");

const {
  createReview,
  getTicketReview,
  getCustomerFeedback
} = require("../controllers/reviewController");

const router = express.Router();

router.use(protect);
router.use(allowRoles("customer"));

router.get(
  "/feedback",
  getCustomerFeedback
);

router.post(
  "/tickets/:id/review",
  createReview
);

router.get(
  "/tickets/:id/review",
  getTicketReview
);

module.exports = router;