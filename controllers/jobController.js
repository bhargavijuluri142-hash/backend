const mongoose = require("mongoose");
const { sectors, getJobModel } = require("../models/jobModels");

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function findJobById(id, sector) {
    const candidates = sector ? [sector] : sectors;
    for (const candidate of candidates) {
        const Model = getJobModel(candidate);
        const job = await Model.findById(id);
        if (job) return { job, Model };
    }
    return null;
}

const createJob = async (req, res) => {
    try {
        const { title, company, location, description, sector } = req.body;
        if (!title || !company || !location || !description || !sector) {
            return res.status(400).json({
                message: "Title, company, location, description and sector are required"
            });
        }
        if (!sectors.includes(sector)) {
            return res.status(400).json({
                message: `Invalid sector. Choose one of: ${sectors.join(", ")}`
            });
        }

        const Model = getJobModel(sector);
        const job = await Model.create({
            title: req.body.title,
            company: req.body.company,
            location: req.body.location,
            description: req.body.description,
            sector,
            requirements: req.body.requirements || [],
            salary: req.body.salary || "Not specified",
            jobType: req.body.jobType || "Full-time",
            experience: req.body.experience || "Fresher",
            skills: req.body.skills || [],
            postedBy: req.user.userId
        });
        return res.status(201).json({ message: "Job created successfully", job });
    } catch (error) {
        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({ message: "Invalid job details" });
        }
        console.error(error);
        return res.status(500).json({ message: "Server error" });
    }
};

const getJobs = async (req, res) => {
    try {
        const { search = "", location = "", jobType, sector, page = "1", limit = "10" } = req.query;
        if (typeof search !== "string" || typeof location !== "string" || search.length > 100 || location.length > 100) {
            return res.status(400).json({ message: "Search and location must be strings of at most 100 characters" });
        }
        if (sector !== undefined && !sectors.includes(sector)) {
            return res.status(400).json({ message: `Invalid sector. Choose one of: ${sectors.join(", ")}` });
        }
        const pageNumber = Number(page);
        const limitNumber = Number(limit);
        if (!/^[1-9]\d*$/.test(String(page)) || !/^[1-9]\d*$/.test(String(limit)) || !Number.isSafeInteger(pageNumber) || !Number.isSafeInteger(limitNumber) || limitNumber > 50) {
            return res.status(400).json({ message: "Page must be positive and limit must be between 1 and 50" });
        }

        const filter = {};
        if (search.trim()) {
            const safeSearch = escapeRegex(search.trim());
            filter.$or = [
                { title: { $regex: safeSearch, $options: "i" } },
                { company: { $regex: safeSearch, $options: "i" } },
                { description: { $regex: safeSearch, $options: "i" } }
            ];
        }
        if (location.trim()) filter.location = { $regex: escapeRegex(location.trim()), $options: "i" };
        if (jobType !== undefined) filter.jobType = jobType;

        const chosenSectors = sector ? [sector] : sectors;
        const skip = (pageNumber - 1) * limitNumber;
        const results = await Promise.all(chosenSectors.map(async (item) => {
            const Model = getJobModel(item);
            const [jobs, count] = await Promise.all([
                Model.find(filter).populate("postedBy", "name email").sort({ createdAt: -1 }).limit(skip + limitNumber).maxTimeMS(5000),
                Model.countDocuments(filter).maxTimeMS(5000)
            ]);
            return { jobs, count };
        }));
        const jobs = results.flatMap((result) => result.jobs)
            .sort((a, b) => b.createdAt - a.createdAt)
            .slice(skip, skip + limitNumber);
        const totalJobs = results.reduce((sum, result) => sum + result.count, 0);
        return res.json({ jobs, pagination: { currentPage: pageNumber, totalPages: Math.ceil(totalJobs / limitNumber), totalJobs } });
    } catch (error) {
        if (error.code === 50 || error.name === "MongooseError") return res.status(503).json({ message: "Search took too long. Please try again." });
        console.error(error);
        return res.status(500).json({ message: "Server error" });
    }
};

const getMyJobs = async (req, res) => {
    try {
        const results = await Promise.all(sectors.map((sector) => getJobModel(sector).find({ postedBy: req.user.userId }).populate("postedBy", "name email")));
        const jobs = results.flat().sort((a, b) => b.createdAt - a.createdAt);
        return res.json({ jobs });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Server error" });
    }
};

const getJobById = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid job ID" });
        const found = await findJobById(req.params.id);
        if (!found) return res.status(404).json({ message: "Job not found" });
        await found.job.populate("postedBy", "name email");
        return res.json({ job: found.job });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Server error" });
    }
};

const updateJob = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid job ID" });
        const found = await findJobById(req.params.id);
        if (!found) return res.status(404).json({ message: "Job not found" });
        if (found.job.postedBy.toString() !== req.user.userId) return res.status(403).json({ message: "You are not allowed to update this job" });
        const allowedFields = ["title", "company", "location", "description", "requirements", "salary", "jobType", "experience", "skills"];
        const updates = {};
        allowedFields.forEach((field) => { if (req.body[field] !== undefined) updates[field] = req.body[field]; });
        const job = await found.Model.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
        return res.json({ message: "Job updated successfully", job });
    } catch (error) {
        if (error.name === "ValidationError" || error.name === "CastError") return res.status(400).json({ message: "Invalid job details" });
        console.error(error);
        return res.status(500).json({ message: "Server error" });
    }
};

const deleteJob = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid job ID" });
        const found = await findJobById(req.params.id);
        if (!found) return res.status(404).json({ message: "Job not found" });
        if (found.job.postedBy.toString() !== req.user.userId) return res.status(403).json({ message: "You are not allowed to delete this job" });
        await found.Model.findByIdAndDelete(req.params.id);
        return res.json({ message: "Job deleted successfully" });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Server error" });
    }
};

module.exports = { createJob, getJobs, getMyJobs, getJobById, updateJob, deleteJob, findJobById };
