const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema(
    {
        job: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },

        jobSector: {
            type: String,
            enum: ["IT", "Non-IT", "Marketing"]
        },

        applicant: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        coverLetter: {
            type: String,
            default: ""
        },

        status: {
            type: String,
            enum: [
                "Applied",
                "Reviewing",
                "Shortlisted",
                "Rejected"
            ],
            default: "Applied"
        }
    },
    {
        timestamps: true
    }
);

applicationSchema.index(
    { job: 1, applicant: 1 },
    { unique: true }
);

module.exports = mongoose.model("Application", applicationSchema);
