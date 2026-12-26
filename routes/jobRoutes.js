const express = require("express");
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const jobController = require("../controllers/jobController");

const router = express.Router();

router.post(
    "/",
    protect,
    authorizeRoles("recruiter", "admin"),
    jobController.createJob
);

router.get("/", jobController.getJobs);

router.get(
    "/mine",
    protect,
    authorizeRoles("recruiter", "admin"),
    jobController.getMyJobs
);

router.get("/:id", jobController.getJobById);

router.put(
    "/:id",
    protect,
    authorizeRoles("recruiter", "admin"),
    jobController.updateJob
);

router.delete(
    "/:id",
    protect,
    authorizeRoles("recruiter", "admin"),
    jobController.deleteJob
);

module.exports = router;
