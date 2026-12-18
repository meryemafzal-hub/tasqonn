// Risk score routes: per-task and per-member scores for a project, with reasons.
// Only supervisors of the project's team (or ADMIN) may see them.
const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { canSuperviseTeam, getProjectTeamId } = require("../services/access");
const { COUNTED_EVIDENCE } = require("../services/evidenceRules");
const { scoreTask, scoreMembers, teamWorkloadSkew } = require("../services/riskScoring");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers
router.use(requireAuth);

// GET /api/risk/project/:projectId
router.get("/project/:projectId", async (req, res) => {
  try {
    const projectId = Number(req.params.projectId);
    const teamId = await getProjectTeamId(projectId);
    if (teamId === null) return res.status(404).json({ error: "Project not found" });
    if (!(await canSuperviseTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }

    const [tasks, team] = await Promise.all([
      prisma.task.findMany({
        where: { projectId },
        include: {
          anomalies: true,
          timeLogs: true,
          _count: { select: { evidence: { where: COUNTED_EVIDENCE } } },
        },
      }),
      prisma.team.findUnique({
        where: { id: teamId },
        include: { members: { include: { user: { select: { id: true, name: true } } } } },
      }),
    ]);

    // Task scores: the flags on each task, combined.
    const taskScores = tasks
      .map((t) => ({
        taskId: t.id,
        title: t.title,
        status: t.status,
        ...scoreTask(t.anomalies),
      }))
      .filter((t) => t.score > 0)
      .sort((a, b) => b.score - a.score);

    // Member scores: each member's logs and tasks in this project.
    const members = team.members
      .filter((m) => m.roleInTeam === "MEMBER")
      .map((m) => ({
        id: m.user.id,
        name: m.user.name,
        timeLogs: tasks.flatMap((t) => t.timeLogs.filter((l) => l.userId === m.user.id)),
        tasks: tasks
          .filter((t) => t.assignedToId === m.user.id)
          .map((t) => ({
            status: t.status,
            evidenceCount: t._count.evidence,
            openFlags: t.anomalies.filter((a) => !a.resolved).length,
          })),
      }));

    const memberScores = scoreMembers(members)
      .map(({ features, ...rest }) => rest)
      .sort((a, b) => b.score - a.score);

    res.json({
      tasks: taskScores,
      members: memberScores,
      workloadGini: Math.round(teamWorkloadSkew(members) * 100) / 100,
    });
  } catch (err) {
    console.error("risk scores error:", err);
    res.status(500).json({ error: "Failed to compute risk scores" });
  }
});

module.exports = router;
