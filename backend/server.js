// TasqOn backend entry point.
require("dotenv").config();

const http = require("http");
const express = require("express");
const cors = require("cors");
const { Server } = require("socket.io");

const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const teamRoutes = require("./routes/teams");
const projectRoutes = require("./routes/projects");
const taskRoutes = require("./routes/tasks");
const timelogRoutes = require("./routes/timelogs");
const evidenceRoutes = require("./routes/evidence");
const anomalyRoutes = require("./routes/anomalies");
const dashboardRoutes = require("./routes/dashboard");
const sprintRoutes = require("./routes/sprints");
const skillRoutes = require("./routes/skills");
const reportRoutes = require("./routes/reports");
const githubRoutes = require("./routes/github");
const auditRoutes = require("./routes/audit");
const riskRoutes = require("./routes/risk");
const notificationRoutes = require("./routes/notifications");
const flowRoutes = require("./routes/flow");
const commentRoutes = require("./routes/comments");
const checklistRoutes = require("./routes/checklist");
const labelRoutes = require("./routes/labels");
const multer = require("multer");
const { userFromToken } = require("./middleware/auth");
const { memberTeamIds } = require("./services/access");
const { startCronJobs } = require("./services/cronService");
const { setIo } = require("./services/notifications");
const { securityHeaders } = require("./middleware/securityHeaders");
const { rateLimit } = require("./middleware/rateLimit");

const app = express();

// Do not announce "X-Powered-By: Express" to attackers.
app.disable("x-powered-by");

// Behind a proxy (Render, Railway, Nginx, ...) set TRUST_PROXY=1 in .env (the number of
// proxies in front of the server), so req.ip is the visitor's address and not the proxy's.
// Left unset, X-Forwarded-For is ignored, so nobody can fake their IP to dodge rate limits.
const trustProxy = Number(process.env.TRUST_PROXY);
if (Number.isInteger(trustProxy) && trustProxy > 0) app.set("trust proxy", trustProxy);

// ---------- Global middleware ----------
app.use(securityHeaders);

// Only the frontend origin(s) listed in CORS_ORIGIN (comma-separated) may call the API.
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
if (process.env.NODE_ENV === "production" && !process.env.CORS_ORIGIN) {
  throw new Error("Set CORS_ORIGIN in backend/.env to your frontend's address before running in production");
}
if (allowedOrigins.includes("*")) {
  throw new Error('CORS_ORIGIN must list real addresses, not "*"');
}
app.use(cors({ origin: allowedOrigins }));

// Every IP address: at most API_RATE_LIMIT requests per 5 minutes (default 1000), which
// normal use never reaches. Raise it in .env if many people share one network (a campus
// Wi-Fi shows up as one IP). Stricter limits sit on login and uploads.
const apiRateLimit = Number(process.env.API_RATE_LIMIT) || 1000;
app.use("/api", rateLimit({ windowMs: 5 * 60 * 1000, max: apiRateLimit, perRoute: false, byEmail: false }));

// Keep the raw bytes too: GitHub's webhook signature is computed over them.
// 100 KB is plenty for any JSON this API takes (files go through multer, not here).
app.use(
  express.json({
    limit: "100kb",
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);

// NOTE: uploaded evidence is deliberately NOT served statically.
// Files are only reachable through GET /api/evidence/:id/file, which checks
// the login token and team membership first.

// ---------- Routes ----------
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/timelogs", timelogRoutes);
app.use("/api/evidence", evidenceRoutes);
app.use("/api/anomalies", anomalyRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/sprints", sprintRoutes);
app.use("/api/skills", skillRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/github", githubRoutes);
app.use("/api/audit", auditRoutes);
app.use("/api/risk", riskRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/flow", flowRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/checklist", checklistRoutes);
app.use("/api/labels", labelRoutes);

// ---------- Errors that reach Express ----------
// Unknown API routes get JSON, not Express's HTML page.
app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Errors thrown before a route runs (broken JSON, a file that is too big, ...).
// Answer in JSON and never send the stack trace, which shows the server's file paths.
// Express knows this is an error handler because it takes four arguments.
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    const message = err.code === "LIMIT_FILE_SIZE" ? "File is too large (20 MB at most)" : "Invalid file upload";
    return res.status(status).json({ error: message });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body is not valid JSON" });
  }
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: "Invalid request" });
  }
  console.error("unhandled error:", err);
  res.status(500).json({ error: "Something went wrong" });
});

// ---------- HTTP + Socket.io server ----------
// Socket.io is wired up so the instance exists, but Part 1 does not push a
// real-time feed yet (that is Part 2 scope).
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: allowedOrigins },
  // Clients never send big messages; refuse anything over 100 KB.
  maxHttpBufferSize: 100 * 1024,
});

// Reject sockets that do not present a valid login token.
io.use(async (socket, next) => {
  try {
    const user = await userFromToken(socket.handshake.auth.token);
    if (!user) return next(new Error("Unauthorized"));
    socket.user = user;
    next();
  } catch (err) {
    next(new Error("Unauthorized"));
  }
});

io.on("connection", async (socket) => {
  // A private room per person, used for notifications.
  socket.join(`user:${socket.user.id}`);
  // Each socket only joins the rooms of teams the user belongs to, so live
  // activity from other teams is never delivered to them.
  // A database error here must not crash the whole server, so it is caught and logged.
  try {
    const teamIds = await memberTeamIds(socket.user.id);
    teamIds.forEach((id) => socket.join(`team:${id}`));
  } catch (err) {
    console.error("Could not load the teams of a connecting socket:", err.message);
  }
  console.log("Socket connected:", socket.id);
  socket.on("disconnect", () => {
    console.log("Socket disconnected:", socket.id);
  });
});

// Make io available to routes via req.app.get("io") if ever needed.
app.set("io", io);
setIo(io);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  startCronJobs();
  console.log(`TasqOn backend running on http://localhost:${PORT}`);
});
