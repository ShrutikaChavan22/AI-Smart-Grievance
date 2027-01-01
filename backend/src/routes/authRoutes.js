
const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { createHmac, randomInt, timingSafeEqual } = require("crypto");

const normalizeEmail = (email) => email.trim().toLowerCase();
const normalizePhone = (phone) => phone.replace(/\D/g, "");
const isValidPhone = (phone) =>
    typeof phone === "string" && /^\d{10,15}$/.test(normalizePhone(phone));

const hashOtp = (userId, otp) =>
    createHmac("sha256", process.env.OTP_HASH_SECRET || process.env.JWT_SECRET)
        .update(`${userId}:${otp}`)
        .digest("hex");

const createUserSession = (user, res) => {
    const token = jwt.sign(
        {
            id: user.id,
            email: user.email,
            phone: user.phone,
            role: user.role
        },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
    );

    res.status(200).json({
        message: "Login successful",
        token,
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role
        }
    });
};

const getTwilioConfig = () => {
    const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER } = process.env;
    const countryCode = process.env.TWILIO_DEFAULT_COUNTRY_CODE || "91";

    if (
        !TWILIO_ACCOUNT_SID ||
        !TWILIO_AUTH_TOKEN ||
        !TWILIO_PHONE_NUMBER ||
        !process.env.JWT_SECRET ||
        !/^\d{1,3}$/.test(countryCode)
    ) {
        return null;
    }

    return {
        accountSid: TWILIO_ACCOUNT_SID,
        authToken: TWILIO_AUTH_TOKEN,
        from: TWILIO_PHONE_NUMBER,
        countryCode
    };
};

const sendSms = async ({ accountSid, authToken, from }, to, body) => {
    const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
        {
            method: "POST",
            headers: {
                Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({ To: to, From: from, Body: body }),
            signal: AbortSignal.timeout(10000)
        }
    );

    if (!response.ok) {
        throw new Error(`Twilio request failed with status ${response.status}`);
    }
};

const toE164 = (phone, countryCode) =>
    `+${phone.length === 10 ? `${countryCode}${phone}` : phone}`;

router.get("/phone-login-status", (req, res) => {
    res.status(200).json({
        enabled: Boolean(getTwilioConfig())
    });
});

// User registration
router.post("/register", async (req, res) => {
    try {
        const { name, email, phone, password } = req.body;

        if (!name || !email || !phone || !password) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        if (!isValidPhone(phone)) {
            return res.status(400).json({
                message: "Please enter a valid phone number with 10 to 15 digits"
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters"
            });
        }

        const normalizedEmail = normalizeEmail(email);
        const normalizedPhone = normalizePhone(phone);

        const existingUser = await pool.query(
            "SELECT id FROM users WHERE LOWER(email) = $1 OR phone = $2",
            [normalizedEmail, normalizedPhone]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                message: "Email or phone number is already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const result = await pool.query(
            `INSERT INTO users (name, email, phone, password)
             VALUES ($1, $2, $3, $4)
             RETURNING id, name, email, phone, role`,
            [name.trim(), normalizedEmail, normalizedPhone, hashedPassword]
        );

        res.status(201).json({
            message: "Registration successful",
            user: result.rows[0]
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Registration failed"
        });
    }
});

router.post("/login/send-otp", async (req, res) => {
    try {
        const { phone } = req.body;
        if (!isValidPhone(phone)) {
            return res.status(400).json({ message: "Enter a valid phone number" });
        }

        const twilioConfig = getTwilioConfig();
        if (!twilioConfig) {
            return res.status(503).json({
                message: "Phone login is not configured on the server"
            });
        }

        const normalizedPhone = normalizePhone(phone);
        const userResult = await pool.query(
            "SELECT id FROM users WHERE phone = $1",
            [normalizedPhone]
        );
        if (userResult.rows.length === 0) {
            return res.status(404).json({
                message: "No account is registered with this phone number"
            });
        }

        const userId = userResult.rows[0].id;
        const otp = randomInt(100000, 1000000).toString();
        const otpHash = hashOtp(userId, otp);
        const challenge = await pool.query(
            `INSERT INTO phone_otp_challenges
                (user_id, otp_hash, expires_at, attempts, last_sent_at)
             VALUES ($1, $2, NOW() + INTERVAL '5 minutes', 0, NOW())
             ON CONFLICT (user_id) DO UPDATE SET
                otp_hash = EXCLUDED.otp_hash,
                expires_at = EXCLUDED.expires_at,
                attempts = 0,
                last_sent_at = NOW()
             WHERE phone_otp_challenges.last_sent_at <= NOW() - INTERVAL '60 seconds'
             RETURNING user_id`,
            [userId, otpHash]
        );
        if (challenge.rows.length === 0) {
            return res.status(429).json({
                message: "Please wait before requesting another OTP"
            });
        }

        try {
            await sendSms(
                twilioConfig,
                toE164(normalizedPhone, twilioConfig.countryCode),
                `Your SmartGrievance login code is ${otp}. It expires in 5 minutes.`
            );
        } catch (error) {
            await pool.query(
                "DELETE FROM phone_otp_challenges WHERE user_id = $1 AND otp_hash = $2",
                [userId, otpHash]
            );
            console.error("Twilio SMS request failed:", error.message);
            return res.status(502).json({
                message: "Unable to send OTP. Please try again later."
            });
        }

        res.status(200).json({
            message: "OTP sent to your registered phone number"
        });
    } catch (error) {
        console.error("OTP request failed:", error.message);
        res.status(500).json({
            message: "Unable to send OTP. Please try again later."
        });
    }
});

router.post("/login/verify-otp", async (req, res) => {
    try {
        const { phone, otp } = req.body;
        if (!isValidPhone(phone) || typeof otp !== "string" || !/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                message: "Enter a valid phone number and 6-digit OTP"
            });
        }

        const normalizedPhone = normalizePhone(phone);
        const userResult = await pool.query(
            "SELECT id, name, email, phone, role FROM users WHERE phone = $1",
            [normalizedPhone]
        );
        if (userResult.rows.length === 0) {
            return res.status(401).json({ message: "Invalid or expired OTP" });
        }

        const user = userResult.rows[0];
        const challengeResult = await pool.query(
            `SELECT otp_hash FROM phone_otp_challenges
             WHERE user_id = $1 AND expires_at > NOW() AND attempts < 5`,
            [user.id]
        );
        if (challengeResult.rows.length === 0) {
            return res.status(401).json({ message: "Invalid or expired OTP" });
        }

        const providedHash = hashOtp(user.id, otp);
        const expectedHash = Buffer.from(challengeResult.rows[0].otp_hash, "hex");
        const actualHash = Buffer.from(providedHash, "hex");
        if (
            expectedHash.length !== actualHash.length ||
            !timingSafeEqual(expectedHash, actualHash)
        ) {
            await pool.query(
                `UPDATE phone_otp_challenges
                 SET attempts = attempts + 1
                 WHERE user_id = $1 AND expires_at > NOW() AND attempts < 5`,
                [user.id]
            );
            return res.status(401).json({ message: "Invalid or expired OTP" });
        }

        const consumedChallenge = await pool.query(
            `DELETE FROM phone_otp_challenges
             WHERE user_id = $1 AND otp_hash = $2
                AND expires_at > NOW() AND attempts < 5
             RETURNING user_id`,
            [user.id, providedHash]
        );
        if (consumedChallenge.rows.length === 0) {
            return res.status(401).json({ message: "Invalid or expired OTP" });
        }

        createUserSession(user, res);
    } catch (error) {
        console.error(error.message);
        res.status(500).json({ message: "OTP verification failed" });
    }
});

// Email login remains password-based; phone login must use the OTP endpoints.
router.post("/login", async (req, res) => {
    try {
        const { identifier, email, password } = req.body;
        const loginIdentifier = typeof identifier === "string"
            ? identifier.trim()
            : typeof email === "string"
                ? email.trim()
                : "";

        if (!loginIdentifier || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }
        if (!loginIdentifier.includes("@")) {
            return res.status(400).json({
                message: "Use phone number verification to log in with a phone"
            });
        }

        const result = await pool.query(
            "SELECT * FROM users WHERE LOWER(email) = $1",
            [normalizeEmail(loginIdentifier)]
        );
        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const user = result.rows[0];
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        createUserSession(user, res);
    } catch (error) {
        console.error(error.message);
        res.status(500).json({ message: "Login failed" });
    }
});

module.exports = router;