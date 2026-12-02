// TasqOn backend entry point.
require("dotenv").config();

const http = require("http");
const express = require("express");
const cors = require("cors");
const path = require("path");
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
const { startCronJobs } = require("./services/cronService");

const app = express();

// ---------- Global middleware ----------
app.use(cors());
app.use(express.json());

// Serve uploaded evidence files statically (used in later milestones).
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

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

// ---------- HTTP + Socket.io server ----------
// Socket.io is wired up so the instance exists, but Part 1 does not push a
// real-time feed yet (that is Part 2 scope).
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
});

io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);
  socket.on("disconnect", () => {
    console.log("Socket disconnected:", socket.id);
  });
});

// Make io available to routes via req.app.get("io") if ever needed.
app.set("io", io);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  startCronJobs();
  console.log(`TasqOn backend running on http://localhost:${PORT}`);
});
