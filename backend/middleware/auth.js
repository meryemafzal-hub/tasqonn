// JWT authentication + role-based authorization middleware.
const jwt = require("jsonwebtoken");
const prisma = require("../prisma/client");
const { tokenStillValid } = require("../services/session");

// No fallback: a guessable default secret would let anyone forge tokens.
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be set in backend/.env and be at least 32 characters long");
}

// Turn a token into { id, role }, or null if it must be refused.
// The role is read from the database, not the token, so a role change applies at once,
// and tokens issued before a password reset stop working.
async function userFromToken(token) {
  let payload;
  try {
    // Only accept the algorithm we sign with, never one named inside the token.
    payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  } catch (err) {
    return null;
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: { id: true, role: true, sessionsValidFrom: true },
  });
  if (!user || !tokenStillValid(payload.iat, user.sessionsValidFrom)) return null;
  return { id: user.id, role: user.role };
}

// Verify the "Authorization: Bearer <token>" header and attach req.user.
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Missing or malformed Authorization header" });
  }

  try {
    const user = await userFromToken(token);
    if (!user) return res.status(401).json({ error: "Invalid or expired token" });
    req.user = user;
    next();
  } catch (err) {
    console.error("auth check error:", err);
    return res.status(500).json({ error: "Could not check your login" });
  }
}

// Allow the request only if req.user.role is one of the given roles.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden: insufficient role" });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole, userFromToken, JWT_SECRET };
