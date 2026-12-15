// Dashboard aggregate routes: high-level stats + a member-focused summary.
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { memberTeamIds } = require("../services/access");
const { dailyTotals, trendStart } = require("../services/trends");

const router = express.Router();

router.use(requireAuth);

// GET /api/dashboard/stats → counts scoped to the teams the user belongs to,
// plus `trends`: what was added on each of the last 7 days.
router.get("/stats", async (req, res) => {
  try {
    const teamIds = await memberTeamIds(req.user.id);

    // Projects in the user's teams.
    const projects = await prisma.project.findMany({
      where: { teamId: { in: teamIds } },
      select: { id: true, createdAt: true },
    });
    const projectIds = projects.map((p) => p.id);
    const now = new Date();
    const since = trendStart(now);

    const [
      taskCount,
      inProgressCount,
      unresolvedAnomalyCount,
      newTasks,
      startedTasks,
      newAnomalies,
    ] = await Promise.all([
      prisma.task.count({ where: { projectId: { in: projectIds } } }),
      prisma.task.count({
        where: { projectId: { in: projectIds }, status: "IN_PROGRESS" },
      }),
      prisma.anomalyLog.count({
        where: { resolved: false, task: { projectId: { in: projectIds } } },
      }),
      prisma.task.findMany({
        where: { projectId: { in: projectIds }, createdAt: { gte: since } },
        select: { createdAt: true },
      }),
      // A task moved back and forth counts once, on the day it was last started.
      prisma.activityLog.findMany({
        where: {
          projectId: { in: projectIds },
          action: "moved to IN_PROGRESS",
          createdAt: { gte: since },
        },
        distinct: ["taskId"],
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
      // Every flag raised, including ones that have been resolved since.
      prisma.anomalyLog.findMany({
        where: { task: { projectId: { in: projectIds } }, detectedAt: { gte: since } },
        select: { detectedAt: true },
      }),
    ]);

    res.json({
      projectCount: projectIds.length,
      taskCount,
      inProgressCount,
      unresolvedAnomalyCount,
      trends: {
        projects: dailyTotals(projects.map((p) => ({ at: p.createdAt })), now),
        tasks: dailyTotals(newTasks.map((t) => ({ at: t.createdAt })), now),
        started: dailyTotals(startedTasks.map((a) => ({ at: a.createdAt })), now),
        anomalies: dailyTotals(newAnomalies.map((a) => ({ at: a.detectedAt })), now),
      },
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
    const now = new Date();
    const weekAgo = trendStart(now);
    const weekLogs = await prisma.timeLog.findMany({
      where: { userId: req.user.id, loggedAt: { gte: weekAgo } },
      select: { hours: true, loggedAt: true },
    });

    // My most recent evidence uploads (with status).
    const myRecentEvidence = await prisma.evidenceFile.findMany({
      where: { uploadedById: req.user.id },
      include: { task: { select: { id: true, title: true } } },
      orderBy: { uploadedAt: "desc" },
      take: 5,
    });

    // All my uploads (the list above stops at 5), and the recent ones for the chart.
    const myEvidenceCount = await prisma.evidenceFile.count({ where: { uploadedById: req.user.id } });
    const weekEvidence = await prisma.evidenceFile.findMany({
      where: { uploadedById: req.user.id, uploadedAt: { gte: weekAgo } },
      select: { uploadedAt: true },
    });

    res.json({
      myOpenTasks,
      hoursThisWeek: weekLogs.reduce((sum, l) => sum + l.hours, 0),
      myRecentEvidence,
      myEvidenceCount,
      trends: {
        hours: dailyTotals(weekLogs.map((l) => ({ at: l.loggedAt, value: l.hours })), now),
        openTasks: dailyTotals(myOpenTasks.map((t) => ({ at: t.createdAt })), now),
        evidence: dailyTotals(weekEvidence.map((e) => ({ at: e.uploadedAt })), now),
      },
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
