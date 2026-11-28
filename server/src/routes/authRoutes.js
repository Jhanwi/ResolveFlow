const express = require("express");

const {
  register,
  registerOrganization,
  login,
  getMe
} = require("../controllers/authController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/register-organization", registerOrganization);
router.post("/login", login);
router.get("/me", protect, getMe);

module.exports = router;
