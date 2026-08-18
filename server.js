const express = require("express");
const path = require("path");
const crypto = require("crypto");
const helmet = require("helmet");
const { Pool } = require("pg");
require("dotenv").config();

const app = express();
const port = process.env.PORT || 3000;
const DATABASE_URL = process.env.DATABASE_URL;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const SESSION_COOKIE = "loan_ah_session";
const SESSION_MAX_AGE = 60 * 60 * 24;

if (!DATABASE_URL) {
  throw new Error("DATABASE_URL is required.");
}

if (!process.env.SESSION_SECRET) {
  console.warn("SESSION_SECRET is not set. Set it before online deployment.");
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is required in production.");
  }
}

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ["'self'", "https://cdn.jsdelivr.net"],
      connectSrc: ["'self'", "https://api.emailjs.com"],
    },
  },
}));

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
});

const schemaSql = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  username VARCHAR(80) NOT NULL UNIQUE,
  phone_number VARCHAR(24) NOT NULL,
  email_address VARCHAR(150) NOT NULL,
  date_of_birth DATE NOT NULL,
  password VARCHAR(255) NOT NULL,
  access_level VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (access_level IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS access_level VARCHAR(20) NOT NULL DEFAULT 'user';
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_access_level_check;
ALTER TABLE users ADD CONSTRAINT users_access_level_check CHECK (access_level IN ('user', 'admin'));
UPDATE users SET access_level = 'user' WHERE access_level IS NULL OR access_level NOT IN ('user', 'admin');

CREATE TABLE IF NOT EXISTS contact_messages (
  id SERIAL PRIMARY KEY,
  contact_name VARCHAR(150) NOT NULL,
  phone_number VARCHAR(24),
  email_address VARCHAR(150),
  message TEXT NOT NULL,
  preferred_channel VARCHAR(20) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

function sanitizeText(value) {
  if (typeof value !== "string") return "";
  return value.replace(/[<>]/g, "").trim();
}

function sanitizeEmail(value) {
  return sanitizeText(value).toLowerCase();
}

function sanitizePhone(value) {
  return sanitizeText(value).replace(/[^0-9+()\-\s]/g, "").trim();
}

function validatePassword(password) {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(password || "");
}

function normalizeRegistrationCredentials(username, password) {
  const rawUsername = typeof username === "string" ? username : "";
  const rawPassword = typeof password === "string" ? password : "";
  const hasAdminUsername = /-ADMIN/i.test(rawUsername);
  const hasAdminPassword = /-ADMIN/i.test(rawPassword);

  return {
    username: rawUsername.replace(/-ADMIN/gi, "").trim(),
    password: rawPassword.replace(/-ADMIN/gi, ""),
    accessLevel: hasAdminUsername && hasAdminPassword ? "admin" : "user",
  };
}

function parseCookies(request) {
  return Object.fromEntries(
    (request.headers.cookie || "").split(";").filter(Boolean).map((cookie) => {
      const separator = cookie.indexOf("=");
      return [cookie.slice(0, separator).trim(), decodeURIComponent(cookie.slice(separator + 1))];
    })
  );
}

function createSessionToken(user) {
  const payload = Buffer.from(JSON.stringify({
    id: user.id,
    accessLevel: user.access_level,
    expiresAt: Date.now() + SESSION_MAX_AGE * 1000,
  })).toString("base64url");
  const signature = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

function readSessionToken(token) {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expectedSignature = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  const signaturesMatch = signature.length === expectedSignature.length
    && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
  if (!signaturesMatch) return null;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return session.expiresAt > Date.now() ? session : null;
  } catch (error) {
    return null;
  }
}

function setSessionCookie(response, user) {
  const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(createSessionToken(user))}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}${secureFlag}`
  );
}

function requireAdmin(request, response, next) {
  const session = readSessionToken(parseCookies(request)[SESSION_COOKIE]);
  if (!session || session.accessLevel !== "admin") {
    return response.status(403).json({ error: "Admin access required." });
  }

  request.session = session;
  return next();
}

async function initializeDatabase() {
  try {
    await pool.query(schemaSql);
    console.log("Database schema ready.");
  } catch (error) {
    console.error("Database initialization failed:", error.message);
    throw error;
  }
}

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", message: "Loan-AH backend is running." });
});

app.get("/api/contact-config", (_req, res) => {
  res.json({
    whatsappNumber: process.env.WHATSAPP_NUMBER || "2348050000000",
    emailAddress: process.env.EMAIL_ADDRESS || "contact@loan-ah.ng",
    whatsappLabel: "WhatsApp",
    emailLabel: "Email",
    emailJsPublicKey: process.env.EMAILJS_PUBLIC_KEY || "",
    emailJsServiceId: process.env.EMAILJS_SERVICE_ID || "",
    emailJsTemplateId: process.env.EMAILJS_TEMPLATE_ID || "",
  });
});

app.post("/api/contact", async (req, res) => {
  try {
    const rawName = sanitizeText(req.body.name || "");
    const rawPhone = sanitizePhone(req.body.phone || "");
    const rawEmail = sanitizeEmail(req.body.email || "");
    const rawMessage = sanitizeText(req.body.message || "");
    const preferredChannel = sanitizeText(req.body.channel || "whatsapp");

    if (!rawName || !rawMessage) {
      return res.status(400).json({ error: "Name and message are required." });
    }

    const name = rawName.slice(0, 150);
    const phone = rawPhone.slice(0, 24);
    const email = rawEmail.slice(0, 150);
    const message = rawMessage.slice(0, 2000);

    const insertQuery = `
      INSERT INTO contact_messages (contact_name, phone_number, email_address, message, preferred_channel)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id;
    `;

    await pool.query(insertQuery, [name, phone, email, message, preferredChannel]);

    const response = {
      success: true,
      message: "Your enquiry has been logged.",
      payload: {
        name,
        phone,
        email,
        message,
        preferredChannel,
      },
    };

    if (preferredChannel !== "email") {
      const phoneNumber = (process.env.WHATSAPP_NUMBER || "2348050000000").replace(/\D/g, "");
      response.redirect = {
        type: "whatsapp",
        href: `https://wa.me/${phoneNumber}?text=${encodeURIComponent(`Hello Loan-AH, my name is ${name}. ${message}`)}`,
      };
    }

    return res.status(201).json(response);
  } catch (error) {
    console.error("Contact submission failed:", error.message);
    return res.status(500).json({ error: "Unable to store contact request right now." });
  }
});

app.post("/api/register", async (req, res) => {
  try {
    const fullName = sanitizeText(req.body.fullName || "");
    const credentials = normalizeRegistrationCredentials(req.body.username || "", req.body.password || "");
    const username = sanitizeText(credentials.username);
    const phoneNumber = sanitizePhone(req.body.phoneNumber || "");
    const emailAddress = sanitizeEmail(req.body.emailAddress || "");
    const dateOfBirth = sanitizeText(req.body.dateOfBirth || "");
    const password = credentials.password;
    const accessLevel = credentials.accessLevel;

    if (!fullName || !username || !phoneNumber || !emailAddress || !dateOfBirth || !password) {
      return res.status(400).json({ error: "All registration fields are required." });
    }

    if (!validatePassword(password)) {
      return res.status(400).json({
        error: "Password must be at least 8 characters long and include uppercase, lowercase, and a number.",
      });
    }

    const validDate = new Date(dateOfBirth);
    if (Number.isNaN(validDate.getTime())) {
      return res.status(400).json({ error: "Please provide a valid date of birth." });
    }

    const insertQuery = `
      INSERT INTO users (full_name, username, phone_number, email_address, date_of_birth, password, access_level)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, full_name, username, phone_number, email_address, date_of_birth, access_level;
    `;

    const result = await pool.query(insertQuery, [
      fullName,
      username,
      phoneNumber,
      emailAddress,
      validDate.toISOString().slice(0, 10),
      password,
      accessLevel,
    ]);

    return res.status(201).json({
      success: true,
      message: "Registration successful.",
      user: result.rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "Username or phone number is already registered." });
    }

    console.error("Registration failed:", error.message);
    return res.status(500).json({ error: "Unable to complete registration at the moment." });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const rawIdentifier = sanitizeText(req.body.identifier || "");
    const sanitizedPhone = sanitizePhone(rawIdentifier);
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!rawIdentifier || !password) {
      return res.status(400).json({ error: "Full name or phone number and password are required." });
    }

    const query = `
      SELECT id, full_name, username, phone_number, email_address, date_of_birth, password, access_level
      FROM users
      WHERE (
        full_name = $1
        OR phone_number = $2
        OR phone_number = $3
      )
      LIMIT 1;
    `;

    const result = await pool.query(query, [
      rawIdentifier,
      sanitizedPhone,
      sanitizedPhone.replace(/\s+/g, ""),
    ]);

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid account details." });
    }

    const user = result.rows.find((candidate) => candidate.password === password);

    if (!user) {
      return res.status(401).json({ error: "Invalid account details." });
    }

    delete user.password;
    setSessionCookie(res, user);
    return res.json({
      success: true,
      message: "Login successful.",
      user,
    });
  } catch (error) {
    console.error("Login failed:", error.message);
    return res.status(500).json({ error: "Unable to log in right now." });
  }
});

app.post("/api/logout", (_req, res) => {
  const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secureFlag}`);
  return res.json({ success: true });
});

app.get("/api/admin-data", requireAdmin, async (req, res) => {
  try {
    const usersQuery = "SELECT id, full_name, username, phone_number, email_address, date_of_birth, access_level, created_at FROM users ORDER BY id ASC;";
    const contactsQuery = "SELECT * FROM contact_messages ORDER BY id DESC;";

    const [usersResult, contactsResult] = await Promise.all([
      pool.query(usersQuery),
      pool.query(contactsQuery),
    ]);

    return res.json({
      success: true,
      users: usersResult.rows,
      contactMessages: contactsResult.rows,
    });
  } catch (error) {
    console.error("Admin data load failed:", error.message);
    return res.status(500).json({ error: "Unable to load admin data." });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

async function startServer() {
  try {
    await initializeDatabase();
    app.listen(port, () => {
      console.log(`Loan-AH server listening on http://localhost:${port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

startServer();
