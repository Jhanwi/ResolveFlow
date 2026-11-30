const express = require("express");
const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");
const {
  getProfile,
  updateProfile,
  uploadAvatar,
  changePassword
} = require("../controllers/profileController");

const router = express.Router();

router.use(protect);

router.get("/", getProfile);
router.patch("/", updateProfile);
router.post("/avatar", upload.single("avatar"), uploadAvatar);
router.patch("/password", changePassword);

module.exports = router;
