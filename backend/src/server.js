const path = require("path");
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
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

app.get("/", (req, res) => {
    res.json({
        message: "AI Smart Grievance System API is running"
    });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});