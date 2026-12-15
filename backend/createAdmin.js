
require("dotenv").config();

const bcrypt = require("bcrypt");
const pool = require("./src/config/db");

async function createAdmin() {
  try {
    const name = "System Admin";
    const email = "admin@smartgrievance.com";
    const password = "Admin@12345";

    // Check whether this account already exists
    const existing = await pool.query(
      "SELECT id, role FROM users WHERE email = $1",
      [email]
    );

    if (existing.rows.length > 0) {
      console.log(
        "This email already exists. No changes were made."
      );
      return;
    }

    // Hash the password before saving it
    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role`,
      [name, email, hashedPassword, "admin"]
    );

    console.log("Admin account created successfully:");
    console.log(result.rows[0]);
    console.log("Temporary password: Admin@12345");
    console.log("Change this password before real deployment.");
  } catch (error) {
    console.error("Could not create admin:", error.message);
  } finally {
    await pool.end();
  }
}

createAdmin();
