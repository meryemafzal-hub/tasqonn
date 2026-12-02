// Dashboard aggregate routes: high-level stats + a member-focused summary.
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { memberTeamIds } = require("../services/access");

const router = express.Router();

router.use(requireAuth);

// GET /api/dashboard/stats → counts scoped to the teams the user belongs to.
router.get("/stats", async (req, res) => {
  try {
    const teamIds = await memberTeamIds(req.user.id);

    // Projects in the user's teams.
    const projects = await prisma.project.findMany({
      where: { teamId: { in: teamIds } },
      select: { id: true },
    });
    const projectIds = projects.map((p) => p.id);

    const [taskCount, inProgressCount, unresolvedAnomalyCount] = await Promise.all([
      prisma.task.count({ where: { projectId: { in: projectIds } } }),
      prisma.task.count({
        where: { projectId: { in: projectIds }, status: "IN_PROGRESS" },
      }),
      prisma.anomalyLog.count({
        where: { resolved: false, task: { projectId: { in: projectIds } } },
      }),
    ]);

    res.json({
      projectCount: projectIds.length,
      taskCount,
      inProgressCount,
      unresolvedAnomalyCount,
    });
  } catch (err) {
    console.error("dashboard stats error:", err);
    res.status(500).json({ error: "Failed to load stats" });
  }
});

// GET /api/dashboard/my-summary → a member's open tasks + hours this week.
router.get("/my-summary", async (req, res) => {
  try {
    // Open tasks assigned to me (anything not yet DONE).
    const myOpenTasks = await prisma.task.findMany({
      where: { assignedToId: req.user.id, status: { not: "DONE" } },
      include: { project: { select: { id: true, name: true } } },
      orderBy: { dueDate: "asc" },
    });

    // Hours logged by me in the last 7 days.
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekLogs = await prisma.timeLog.aggregate({
      where: { userId: req.user.id, loggedAt: { gte: weekAgo } },
      _sum: { hours: true },
    });

    // My most recent evidence uploads (with status).
    const myRecentEvidence = await prisma.evidenceFile.findMany({
      where: { uploadedById: req.user.id },
      include: { task: { select: { id: true, title: true } } },
      orderBy: { uploadedAt: "desc" },
      take: 5,
    });

    res.json({
      myOpenTasks,
      hoursThisWeek: weekLogs._sum.hours || 0,
      myRecentEvidence,
    });
  } catch (err) {
    console.error("my-summary error:", err);
    res.status(500).json({ error: "Failed to load summary" });
  }
});

// GET /api/dashboard/activity → last 10 activity entries in the user's teams.
router.get("/activity", async (req, res) => {
  try {
    const teamIds = await memberTeamIds(req.user.id);
    const projects = await prisma.project.findMany({
      where: { teamId: { in: teamIds } },
      select: { id: true },
    });
    const projectIds = projects.map((p) => p.id);

    const activity = await prisma.activityLog.findMany({
      where: { projectId: { in: projectIds } },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    res.json(activity);
  } catch (err) {
    console.error("activity error:", err);
    res.status(500).json({ error: "Failed to load activity" });
  }
});

module.exports = router;
