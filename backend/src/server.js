const express = require("express");
const cors = require("cors");
const grievanceRoutes = require("./routes/grievanceRoutes");
const authRoutes = require("./routes/authRoutes");
require("dotenv").config();

const app = express();
const pool = require("./config/db");
app.get("/api/departments", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM departments ORDER BY id"
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error.message);
        res.status(500).json({ error: "Database query failed" });
    }
});

app.use(cors({
    origin: "http://localhost:5173"
}));
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/grievances", grievanceRoutes);

app.get("/", (req, res) => {
    res.json({
        message: "AI Smart Grievance System API is running"
    });
});

const PORT = process.env.PORT || 5000;

const ensureAuthSchema = async () => {
    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS phone VARCHAR(20)
    `);
    await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS users_phone_unique
        ON users(phone)
        WHERE phone IS NOT NULL
    `);
    await pool.query(`
        CREATE TABLE IF NOT EXISTS phone_otp_challenges (
            user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            otp_hash VARCHAR(64) NOT NULL,
            expires_at TIMESTAMP NOT NULL,
            attempts INTEGER NOT NULL DEFAULT 0,
            last_sent_at TIMESTAMP NOT NULL
        )
    `);
};

ensureAuthSchema()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error("Database initialization failed:", error.message);
        process.exit(1);
    });