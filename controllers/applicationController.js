const mongoose = require("mongoose");
const Application = require("../models/Application");
const { sectors, getJobModel } = require("../models/jobModels");

async function loadJob(jobId, sector) {
    const candidates = sector ? [sector] : sectors;
    for (const candidate of candidates) {
        const job = await getJobModel(candidate).findById(jobId)
            .select("title company location jobType salary sector postedBy");
        if (job) return job;
    }
    return null;
}

const getMyApplications = async (req, res) => {
    try {
        const applications = await Application.find({
            applicant: req.user.userId
        })
            .sort({ createdAt: -1 });

        const populatedApplications = await Promise.all(applications.map(async (application) => {
            const item = application.toObject();
            item.job = await loadJob(application.job, application.jobSector);
            return item;
        }));

        return res.json({ applications: populatedApplications });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Server error"
        });
    }
};

const getRecruiterApplications = async (req, res) => {
    try {
        const jobsBySector = await Promise.all(sectors.map((sector) =>
            getJobModel(sector).find({ postedBy: req.user.userId }).select("_id")
        ));

        const jobIds = jobsBySector.flat().map((job) => job._id);
        const applications = await Application.find({
            job: { $in: jobIds }
        })
            .populate("applicant", "name email")
            .sort({ createdAt: -1 });

        const populatedApplications = await Promise.all(applications.map(async (application) => {
            const item = application.toObject();
            item.job = await loadJob(application.job, application.jobSector);
            return item;
        }));

        return res.json({ applications: populatedApplications });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Server error"
        });
    }
};

const updateApplicationStatus = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.applicationId)) {
            return res.status(400).json({
                message: "Invalid application ID"
            });
        }

        const { status } = req.body;
        const allowedStatuses = [
            "Applied",
            "Reviewing",
            "Shortlisted",
            "Rejected"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid application status"
            });
        }

        const application = await Application.findById(req.params.applicationId);

        if (!application) {
            return res.status(404).json({
                message: "Application not found"
            });
        }

        const job = await loadJob(application.job, application.jobSector);
        if (!job) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        if (job.postedBy.toString() !== req.user.userId) {
            return res.status(403).json({
                message: "You are not allowed to update this application"
            });
        }

        application.status = status;
        await application.save();

        return res.json({
            message: "Application status updated successfully",
            application
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Server error"
        });
    }
};

const applyForJob = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.jobId)) {
            return res.status(400).json({
                message: "Invalid job ID"
            });
        }

        const { coverLetter } = req.body;
        const { sector } = req.body;
        const candidates = sector ? [sector] : sectors;
        if (sector && !sectors.includes(sector)) {
            return res.status(400).json({ message: "Invalid sector" });
        }
        let job = null;
        let jobSector = null;
        for (const candidate of candidates) {
            job = await getJobModel(candidate).findById(req.params.jobId);
            if (job) {
                jobSector = candidate;
                break;
            }
        }

        if (!job) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        const existingApplication = await Application.findOne({
            job: req.params.jobId,
            applicant: req.user.userId
        });

        if (existingApplication) {
            return res.status(400).json({
                message: "You have already applied for this job"
            });
        }

        const application = await Application.create({
            job: req.params.jobId,
            jobSector,
            applicant: req.user.userId,
            coverLetter: coverLetter || ""
        });

        return res.status(201).json({
            message: "Application submitted successfully",
            application
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({
                message: "You have already applied for this job"
            });
        }

        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid application details"
            });
        }

        console.error(error);
        return res.status(500).json({
            message: "Server error"
        });
    }
};

module.exports = {
    getMyApplications,
    getRecruiterApplications,
    updateApplicationStatus,
    applyForJob
};
