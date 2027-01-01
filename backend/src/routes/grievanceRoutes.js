const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const multer = require("multer");
const path = require("path");
const crypto = require("crypto");
const fs = require("fs");

const {
    verifyToken,
    verifyAdmin
} = require("../middleware/authMiddleware");

// ==========================================
// CREATE UPLOADS DIRECTORY
// ==========================================

const uploadDir = path.join(__dirname, "../../uploads");
fs.mkdirSync(uploadDir, { recursive: true });

// ==========================================
// CONFIGURE IMAGE STORAGE
// ==========================================

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },

    filename: (req, file, cb) => {
        const extensions = {
            "image/jpeg": ".jpg",
            "image/png": ".png",
            "image/webp": ".webp"
        };

        const extension = extensions[file.mimetype];

        if (!extension) {
            return cb(new Error("Unsupported image type."));
        }

        cb(null, crypto.randomUUID() + extension);
    }
});

// ==========================================
// CONFIGURE IMAGE UPLOAD
// ==========================================

const upload = multer({
    storage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (allowedTypes.includes(file.mimetype)) {
            return cb(null, true);
        }

        cb(
            new Error(
                "Only JPG, PNG and WEBP images are allowed."
            )
        );
    }
});

// ==========================================
// SUBMIT A GRIEVANCE
// ==========================================

router.post("/", verifyToken, (req, res) => {
    upload.single("image")(req, res, async (uploadError) => {

        if (uploadError) {
            const isSizeError =
                uploadError instanceof multer.MulterError &&
                uploadError.code === "LIMIT_FILE_SIZE";

            return res.status(400).json({
                message: isSizeError
                    ? "Image must be 5 MB or smaller."
                    : uploadError.message
            });
        }

        const savedFilePath = req.file?.path;

        try {
            const {
    title,
    description,
    location,
    latitude,
    longitude
} = req.body;

const user_id = req.user.id;

            // Validate required fields
            if (
    !title?.trim() ||
    !description?.trim()
) {
                if (savedFilePath) {
                    fs.unlink(savedFilePath, () => {});
                }

                return res.status(400).json({
                    message:
                        "User, title and description are required."
                });
            }

            // ==========================================
            // VALIDATE GPS COORDINATES
            // ==========================================

            const lat =
                latitude === "" || latitude == null
                    ? null
                    : Number(latitude);

            const lng =
                longitude === "" || longitude == null
                    ? null
                    : Number(longitude);

            if (
                (lat !== null &&
                    (!Number.isFinite(lat) ||
                        lat < -90 ||
                        lat > 90)) ||

                (lng !== null &&
                    (!Number.isFinite(lng) ||
                        lng < -180 ||
                        lng > 180)) ||

                ((lat === null) !== (lng === null))
            ) {
                if (savedFilePath) {
                    fs.unlink(savedFilePath, () => {});
                }

                return res.status(400).json({
                    message:
                        "Please provide valid latitude and longitude together."
                });
            }

            // ==========================================
            // IMAGE URL
            // ==========================================

            const imageUrl = req.file
                ? `/uploads/${req.file.filename}`
                : null;

            console.log(
                "Grievance submission route reached"
            );

            // ==========================================
            // CALL PYTHON AI SERVICE
            // ==========================================

            let category;
            let priority;

            try {
                const aiResponse = await fetch(
                    "http://127.0.0.1:8000/classify",
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            title: title.trim(),
                            description: description.trim()
                        })
                    }
                );

                if (!aiResponse.ok) {
                    throw new Error(
                        `AI service returned status ${aiResponse.status}`
                    );
                }

                const aiResult = await aiResponse.json();

                category = aiResult.category;
                priority = aiResult.priority.toLowerCase();

                // Validate AI category
                if (
                    typeof category !== "string" ||
                    !category.trim()
                ) {
                    throw new Error(
                        "AI service did not return a valid category."
                    );
                }

                // Validate AI priority
                if (
                    !["low", "medium", "high"].includes(priority)
                ) {
                    throw new Error(
                        "AI service did not return a valid priority."
                    );
                }

                console.log(
                    "AI classification result:",
                    aiResult
                );

                console.log(
                    "Category to save:",
                    category
                );

            } catch (aiError) {
                console.error(
                    "AI classification failed:",
                    aiError.message
                );

                if (savedFilePath) {
                    fs.unlink(savedFilePath, () => {});
                }

                return res.status(503).json({
                    message:
                        "AI classification service is unavailable. Please try again."
                });
            }

            // ==========================================
            // MAP CATEGORY TO DEPARTMENT ID
            // ==========================================

            const departmentMap = {
                "water": 1,
                "electricity": 2,
                "roads": 3,
                "sanitation": 4,
                "public infrastructure": 5
            };

            const departmentId =
                departmentMap[
                    category.trim().toLowerCase()
                ] || null;

            console.log(
                "Assigned department ID:",
                departmentId
            );

            // ==========================================
            // SAVE GRIEVANCE IN DATABASE
            // ==========================================

            const result = await pool.query(
                `INSERT INTO grievances
                    (
                        user_id,
                        title,
                        description,
                        category,
                        priority,
                        department_id,
                        location,
                        image_url,
                        latitude,
                        longitude
                    )
                VALUES
                    ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                RETURNING *`,
                [
                    user_id,
                    title.trim(),
                    description.trim(),
                    category.trim(),
                    priority,
                    departmentId,
                    location?.trim() || null,
                    imageUrl,
                    lat,
                    lng
                ]
            );

            console.log(
                "Grievance saved successfully:",
                result.rows[0].id
            );

            return res.status(201).json({
                message:
                    "Grievance submitted successfully.",
                grievance: result.rows[0]
            });

        } catch (error) {
            console.error(
                "Grievance submission error:",
                error
            );

            if (savedFilePath) {
                fs.unlink(savedFilePath, () => {});
            }

            return res.status(500).json({
                message:
                    "Failed to submit grievance."
            });
        }
    });
});

// ==========================================
// GET GRIEVANCES BY USER
// ==========================================

router.get("/user/:userId", verifyToken, async (req, res) => {    try {
        const { userId } = req.params;
        if (
    req.user.role !== "admin" &&
    Number(req.user.id) !== Number(userId)
) {
    return res.status(403).json({
        message: "Access denied. You can only view your own grievances."
    });
}
        const result = await pool.query(
            `SELECT
                id,
                title,
                description,
                category,
                priority,
                department_id,
                status,
                location,
                image_url,
                latitude,
                longitude,
                created_at

             FROM grievances

             WHERE user_id = $1

             ORDER BY created_at DESC`,
            [userId]
        );

        return res.status(200).json(result.rows);

    } catch (error) {
        console.error(
            "Error fetching grievances:",
            error.message
        );

        return res.status(500).json({
            message:
                "Failed to fetch grievances."
        });
    }
});

// ==========================================
// GET ALL GRIEVANCES FOR ADMIN DASHBOARD
// ==========================================

router.get("/", verifyToken, verifyAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                g.id,
                g.user_id,

                u.name AS citizen_name,
                u.email AS citizen_email,

                g.title,
                g.description,
                g.category,
                g.priority,

                -- Department details
                g.department_id,
                d.name AS department_name,

                g.status,
                g.location,
                g.image_url,
                g.latitude,
                g.longitude,
                g.created_at

             FROM grievances g

             LEFT JOIN users u
                ON g.user_id = u.id

             LEFT JOIN departments d
                ON g.department_id = d.id

             ORDER BY g.created_at DESC`
        );

        return res.status(200).json(result.rows);

    } catch (error) {
        console.error(
            "Error fetching all grievances:",
            error.message
        );

        return res.status(500).json({
            message:
                "Failed to fetch all grievances."
        });
    }
});

// ==========================================
// GET GRIEVANCE IMAGE - OWNER OR ADMIN ONLY
// ==========================================

router.get("/:id/image", verifyToken, async (req, res) => {
    try {
        const { id } = req.params;

        // Find the complaint and its image
        const result = await pool.query(
            `SELECT user_id, image_url
             FROM grievances
             WHERE id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Grievance not found."
            });
        }

        const grievance = result.rows[0];

        // Only the complaint owner or an admin can view the image
        if (
            req.user.role !== "admin" &&
            Number(req.user.id) !== Number(grievance.user_id)
        ) {
            return res.status(403).json({
                message: "Access denied. You cannot view this image."
            });
        }

        if (!grievance.image_url) {
            return res.status(404).json({
                message: "No image attached to this grievance."
            });
        }

        // Extract only the filename to prevent path traversal
        const filename = path.basename(grievance.image_url);
        const imagePath = path.join(uploadDir, filename);

        res.setHeader("Cache-Control", "private, no-store");

        return res.sendFile(imagePath, (error) => {
            if (error && !res.headersSent) {
                if (error.code === "ENOENT") {
                    return res.status(404).json({
                        message: "Image file not found."
                    });
                }

                console.error("Image delivery error:", error.message);

                return res.status(500).json({
                    message: "Unable to retrieve image."
                });
            }
        });

    } catch (error) {
        console.error(
            "Protected image route error:",
            error.message
        );

        return res.status(500).json({
            message: "Failed to retrieve grievance image."
        });
    }
});

// ==========================================
// UPDATE GRIEVANCE STATUS - ADMIN ONLY
// ==========================================

router.patch(
    "/:id/status",
    verifyToken,
    verifyAdmin,
    async (req, res) => {
        try {
            const { id } = req.params;
            const { status } = req.body;

            const allowedStatuses = [
                "submitted",
                "in_progress",
                "resolved"
            ];

            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({
                    message:
                        "Invalid grievance status."
                });
            }

            const result = await pool.query(
                `UPDATE grievances

                 SET status = $1,
                     updated_at = CURRENT_TIMESTAMP

                 WHERE id = $2

                 RETURNING id, title, status`,
                [status, id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    message:
                        "Grievance not found."
                });
            }

            return res.json({
                message:
                    "Grievance status updated successfully.",

                grievance: result.rows[0]
            });

        } catch (error) {
            console.error(
                "Error updating grievance status:",
                error.message
            );

            return res.status(500).json({
                message:
                    "Failed to update grievance status."
            });
        }
    }
);

// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;