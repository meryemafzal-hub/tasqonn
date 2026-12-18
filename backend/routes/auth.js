// Auth routes: signup + login. Issues JWTs signed with { id, role }.
const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../prisma/client");
const { JWT_SECRET, requireAuth } = require("../middleware/auth");
const { sendOtpEmail, sendAccountExistsEmail } = require("../utils/mailer");
const { rateLimit } = require("../middleware/rateLimit");
const { cleanText, isValidEmail, isValidPassword, PASSWORD_RULE, MAX_LENGTH } = require("../services/inputRules");

const router = express.Router();

// Roles a person may pick for themselves at signup. ADMIN is never self-service:
// an admin must be created by the seed script or directly in the database.
const SELF_SERVICE_ROLES = ["SUPERVISOR", "MEMBER"];

// Max 10 attempts per 15 minutes per IP on routes that send or check codes/passwords.
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });

// Same answer whether or not the email has an account, so these routes cannot be
// used to find out who is registered.
const SIGNUP_CODE_SENT = "If this email can be used, a verification code has been sent to it";
const RESET_CODE_SENT = "If an account exists for this email, a reset code has been sent to it";

// Emails must be plain text (a JSON object here would become a Prisma filter) and one
// real address: "a@x.com, b@y.com" would make the mailer send the code to both.
// Anything else becomes "", which every route answers with "email is required".
function cleanEmail(value) {
  const email = typeof value === "string" ? value.trim() : "";
  return isValidEmail(email) ? email : "";
}

// Compared against when the email has no account, so a wrong email takes as long to
// refuse as a wrong password and the response time does not reveal who is registered.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString("hex"), 10);

// Only HS256 is accepted, here and in middleware/auth.js.
const JWT_ALGORITHM = "HS256";

// crypto.randomInt is cryptographically secure (Math.random is predictable).
function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

// Create a signed token that lasts 7 days.
function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: "7d", algorithm: JWT_ALGORITHM });
}

// Strip the password before sending a user back to the client.
function safeUser(user) {
  const { password, ...rest } = user;
  return rest;
}

// Second login step, shared by password login and Google login.
// Returns true when the user may be logged in. Otherwise it has already sent the
// response: either "enter the code we just emailed" or "wrong code".
async function passTwoFactor(user, otp, res) {
  if (!user.twoFactorEnabled) return true;

  const where = { email: user.email, purpose: "LOGIN_2FA" };
  if (!otp) {
    const code = generateOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await prisma.otpCode.deleteMany({ where });
    await prisma.otpCode.create({ data: { ...where, code, expiresAt } });
    await sendOtpEmail(user.email, code, "LOGIN_2FA");
    res.json({ requires2FA: true, email: user.email });
    return false;
  }

  const otpRecord = await prisma.otpCode.findFirst({ where: { ...where, code: String(otp) } });
  if (!otpRecord || otpRecord.expiresAt < new Date()) {
    res.status(400).json({ error: "Invalid or expired 2FA code" });
    return false;
  }
  await prisma.otpCode.deleteMany({ where });
  return true;
}

// POST /api/auth/send-otp
router.post("/send-otp", authLimiter, async (req, res) => {
  try {
    const email = cleanEmail(req.body.email);
    const { purpose = "SIGNUP" } = req.body;
    if (!email) {
      return res.status(400).json({ error: "email is required" });
    }
    // Reset and 2FA codes are only sent by their own routes, after their own checks.
    if (purpose !== "SIGNUP") {
      return res.status(400).json({ error: "purpose must be SIGNUP" });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      await sendAccountExistsEmail(email);
      return res.json({ message: SIGNUP_CODE_SENT });
    }

    const code = generateOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.otpCode.deleteMany({ where: { email, purpose } });
    await prisma.otpCode.create({ data: { email, code, purpose, expiresAt } });
    await sendOtpEmail(email, code, purpose);

    return res.json({ message: SIGNUP_CODE_SENT });
  } catch (err) {
    console.error("send-otp error:", err);
    return res.status(500).json({ error: "Failed to send OTP" });
  }
});

// POST /api/auth/signup
router.post("/signup", authLimiter, async (req, res) => {
  try {
    const { password, role, otp } = req.body;
    const email = cleanEmail(req.body.email);
    const name = cleanText(req.body.name, { field: "name", max: MAX_LENGTH.name, required: true });

    if (!req.body.name || !email || !password || !otp) {
      return res.status(400).json({ error: "name, email, password and otp are required" });
    }
    if (name.error) return res.status(400).json({ error: name.error });
    if (!isValidPassword(password)) return res.status(400).json({ error: PASSWORD_RULE });

    const otpRecord = await prisma.otpCode.findFirst({
      where: { email, code: String(otp), purpose: "SIGNUP" },
    });
    if (!otpRecord || otpRecord.expiresAt < new Date()) {
      return res.status(400).json({ error: "Invalid or expired OTP" });
    }

    // Default to MEMBER. Asking for ADMIN (or anything unknown) is refused.
    let finalRole = "MEMBER";
    if (role) {
      if (!SELF_SERVICE_ROLES.includes(role)) {
        return res.status(403).json({ error: "That role cannot be chosen at signup" });
      }
      finalRole = role;
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: "Email already in use" });
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name: name.value, email, password: hashed, role: finalRole, isVerified: true },
    });

    await prisma.otpCode.deleteMany({ where: { email, purpose: "SIGNUP" } });

    const token = signToken(user);
    return res.status(201).json({ token, user: safeUser(user) });
  } catch (err) {
    console.error("signup error:", err);
    return res.status(500).json({ error: "Something went wrong during signup" });
  }
});

// POST /api/auth/forgot-password
router.post("/forgot-password", authLimiter, async (req, res) => {
  try {
    const email = cleanEmail(req.body.email);
    if (!email) {
      return res.status(400).json({ error: "email is required" });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.json({ message: RESET_CODE_SENT });
    }

    const code = generateOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.otpCode.deleteMany({ where: { email, purpose: "RESET_PASSWORD" } });
    await prisma.otpCode.create({
      data: { email, code, purpose: "RESET_PASSWORD", expiresAt },
    });
    await sendOtpEmail(email, code, "RESET_PASSWORD");

    return res.json({ message: RESET_CODE_SENT });
  } catch (err) {
    console.error("forgot-password error:", err);
    return res.status(500).json({ error: "Failed to send reset OTP" });
  }
});

// POST /api/auth/reset-password
router.post("/reset-password", authLimiter, async (req, res) => {
  try {
    const { otp, newPassword } = req.body;
    const email = cleanEmail(req.body.email);
    if (!email || !otp || !newPassword) {
      return res.status(400).json({ error: "email, otp and newPassword are required" });
    }
    if (!isValidPassword(newPassword)) return res.status(400).json({ error: PASSWORD_RULE });

    const otpRecord = await prisma.otpCode.findFirst({
      where: { email, code: String(otp), purpose: "RESET_PASSWORD" },
    });
    if (!otpRecord || otpRecord.expiresAt < new Date()) {
      return res.status(400).json({ error: "Invalid or expired OTP" });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(400).json({ error: "Invalid or expired OTP" });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { email },
      // Log out every device: tokens issued before now stop working (see middleware/auth.js).
      data: { password: hashed, sessionsValidFrom: new Date() },
    });
    await prisma.otpCode.deleteMany({ where: { email, purpose: "RESET_PASSWORD" } });

    return res.json({ message: "Password reset successful" });
  } catch (err) {
    console.error("reset-password error:", err);
    return res.status(500).json({ error: "Failed to reset password" });
  }
});

// POST /api/auth/login (supports optional 2FA email OTP)
router.post("/login", authLimiter, async (req, res) => {
  try {
    const { password, otp } = req.body;
    const email = cleanEmail(req.body.email);

    if (!email || typeof password !== "string" || !password) {
      return res.status(400).json({ error: "email and password are required" });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    // Always run bcrypt, even for an unknown email (see DUMMY_HASH).
    const ok = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
    if (!user || !ok) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    if (!(await passTwoFactor(user, otp, res))) return;

    const token = signToken(user);
    return res.json({ token, user: safeUser(user) });
  } catch (err) {
    console.error("login error:", err);
    return res.status(500).json({ error: "Something went wrong during login" });
  }
});

// PATCH /api/auth/2fa -> toggle 2FA for logged-in user
router.patch("/2fa", requireAuth, async (req, res) => {
  try {
    const { enabled } = req.body;
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: { twoFactorEnabled: Boolean(enabled) },
    });
    return res.json({ user: safeUser(updated) });
  } catch (err) {
    console.error("2fa toggle error:", err);
    return res.status(500).json({ error: "Failed to update 2FA setting" });
  }
});

// POST /api/auth/google -> verify Google ID token & sign in/up (also asks for the 2FA code)
router.post("/google", authLimiter, async (req, res) => {
  try {
    // Without our client id we cannot tell whether a token was issued for this app.
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({ error: "Google sign-in is not configured" });
    }
    const { credential, otp } = req.body;
    if (!credential || typeof credential !== "string") {
      return res.status(400).json({ error: "Google credential token is required" });
    }

    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!resp.ok) {
      return res.status(401).json({ error: "Invalid Google token" });
    }
    const payload = await resp.json();
    if (payload.aud !== process.env.GOOGLE_CLIENT_ID) {
      return res.status(401).json({ error: "Google token audience mismatch" });
    }
    if (!payload.email || payload.email_verified !== "true") {
      return res.status(401).json({ error: "Google account email not verified" });
    }

    let user = await prisma.user.findUnique({ where: { email: payload.email } });
    if (!user) {
      const randomPass = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
      user = await prisma.user.create({
        data: {
          name: String(payload.name || payload.email.split("@")[0]).slice(0, MAX_LENGTH.name),
          email: payload.email,
          password: randomPass,
          role: "MEMBER",
          isVerified: true,
        },
      });
    }

    if (!(await passTwoFactor(user, otp, res))) return;

    const token = signToken(user);
    return res.json({ token, user: safeUser(user) });
  } catch (err) {
    console.error("google auth error:", err);
    return res.status(500).json({ error: "Google authentication failed" });
  }
});

module.exports = router;
