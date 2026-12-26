const express = require("express");
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const applicationController = require("../controllers/applicationController");

const router = express.Router();

router.get(
    "/my",
    protect,
    authorizeRoles("jobseeker"),
    applicationController.getMyApplications
);

router.get(
    "/recruiter",
    protect,
    authorizeRoles("recruiter", "admin"),
    applicationController.getRecruiterApplications
);

router.put(
    "/:applicationId/status",
    protect,
    authorizeRoles("recruiter", "admin"),
    applicationController.updateApplicationStatus
);

router.post(
    "/:jobId",
    protect,
    authorizeRoles("jobseeker"),
    applicationController.applyForJob
);

module.exports = router;
