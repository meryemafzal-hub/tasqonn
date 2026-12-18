// Flow analytics for a project: cycle time, lead time and time per column.
const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { canAccessTeam, getProjectTeamId } = require("../services/access");
const { summarizeFlow, cumulativeFlowSeries } = require("../services/flow");
const { captureProjectSnapshot } = require("../services/taskStatus");

const CFD_DAYS = 30;

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers

router.use(requireAuth);

// GET /api/flow/project/:projectId -> averages, time per column, the tasks stuck longest,
// and the cumulative flow diagram (column counts per day, last 30 days).
router.get("/project/:projectId", async (req, res) => {
  try {
    const projectId = Number(req.params.projectId);
    const teamId = await getProjectTeamId(projectId);
    if (teamId === null) return res.status(404).json({ error: "Project not found" });
    if (!(await canAccessTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }

    const tasks = await prisma.task.findMany({
      where: { projectId },
      select: {
        id: true,
        title: true,
        status: true,
        statusChanges: { select: { fromStatus: true, toStatus: true, changedAt: true } },
      },
    });

    // Refresh today's row first so the last point of the diagram is live.
    await captureProjectSnapshot(projectId);
    const snapshots = await prisma.statusSnapshot.findMany({
      where: { projectId },
      orderBy: { date: "desc" },
      take: CFD_DAYS,
    });

    res.json({ summary: summarizeFlow(tasks), cfd: cumulativeFlowSeries(snapshots) });
  } catch (err) {
    console.error("flow summary error:", err);
    res.status(500).json({ error: "Failed to build flow metrics" });
  }
});

module.exports = router;
