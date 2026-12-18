// Flow analytics for a project: cycle time, lead time and time per column.
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { canAccessTeam, getProjectTeamId } = require("../services/access");
const { summarizeFlow } = require("../services/flow");

const router = express.Router();

router.use(requireAuth);

// GET /api/flow/project/:projectId -> averages, time per column and the tasks stuck longest.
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

    res.json({ summary: summarizeFlow(tasks) });
  } catch (err) {
    console.error("flow summary error:", err);
    res.status(500).json({ error: "Failed to build flow metrics" });
  }
});

module.exports = router;
