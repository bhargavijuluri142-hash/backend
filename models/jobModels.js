const mongoose = require("mongoose");

const sectors = ["IT", "Non-IT", "Marketing"];

const jobSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        company: { type: String, required: true, trim: true },
        location: { type: String, required: true, trim: true },
        description: { type: String, required: true },
        sector: { type: String, enum: sectors, required: true },
        requirements: { type: [String], default: [] },
        salary: { type: String, default: "Not specified" },
        jobType: {
            type: String,
            enum: ["Full-time", "Part-time", "Internship", "Contract"],
            default: "Full-time"
        },
        experience: { type: String, default: "Fresher" },
        skills: { type: [String], default: [] },
        postedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    { timestamps: true }
);

const modelNames = {
    IT: "ITJob",
    "Non-IT": "NonITJob",
    Marketing: "MarketingJob"
};

const collectionNames = {
    IT: "jobs_it",
    "Non-IT": "jobs_non_it",
    Marketing: "jobs_marketing"
};

function getJobModel(sector) {
    if (!modelNames[sector]) return null;
    return mongoose.models[modelNames[sector]] ||
        mongoose.model(modelNames[sector], jobSchema, collectionNames[sector]);
}

module.exports = { sectors, getJobModel };
