const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
  canAccessTeam,
  canSuperviseTeam,
  accessibleTeamIds,
  getProjectTeamId,
  getTaskWithTeam,
} = require("../services/access");

// Team that owns a sprint, or null if the sprint does not exist.
async function getSprintTeamId(sprintId) {
  const sprint = await prisma.sprint.findUnique({
    where: { id: sprintId },
    select: { project: { select: { teamId: true } } },
  });
  return sprint ? sprint.project.teamId : null;
}

const router = express.Router();
router.use(requireAuth);

// GET /api/sprints?projectId=... -> list sprints for a project with their tasks
router.get("/", async (req, res) => {
  try {
    const projectId = req.query.projectId ? Number(req.query.projectId) : undefined;
    let where;
    if (projectId) {
      const teamId = await getProjectTeamId(projectId);
      if (teamId === null) return res.status(404).json({ error: "Project not found" });
      if (!(await canAccessTeam(req.user, teamId))) {
        return res.status(403).json({ error: "Forbidden: not your team" });
      }
      where = { projectId };
    } else {
      const teamIds = await accessibleTeamIds(req.user);
      where = teamIds ? { project: { teamId: { in: teamIds } } } : undefined;
    }
    const sprints = await prisma.sprint.findMany({
      where,
      include: {
        tasks: {
          include: { assignedTo: { select: { id: true, name: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { startDate: "asc" },
    });
    res.json(sprints);
  } catch (err) {
    console.error("list sprints error:", err);
    res.status(500).json({ error: "Failed to fetch sprints" });
  }
});

// POST /api/sprints -> create a sprint
router.post("/", requireRole("ADMIN", "SUPERVISOR"), async (req, res) => {
  try {
    const { name, goal, projectId, startDate, endDate, status } = req.body;
    if (!name || !projectId || !startDate || !endDate) {
      return res.status(400).json({ error: "name, projectId, startDate and endDate are required" });
    }
    const teamId = await getProjectTeamId(Number(projectId));
    if (teamId === null) return res.status(404).json({ error: "Project not found" });
    if (!(await canSuperviseTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }
    const sprint = await prisma.sprint.create({
      data: {
        name,
        goal: goal || null,
        projectId: Number(projectId),
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        status: ["PLANNED", "ACTIVE", "COMPLETED"].includes(status) ? status : "PLANNED",
      },
    });
    res.status(201).json(sprint);
  } catch (err) {
    console.error("create sprint error:", err);
    res.status(500).json({ error: "Failed to create sprint" });
  }
});

// PATCH /api/sprints/:id -> update sprint status/details
router.patch("/:id", requireRole("ADMIN", "SUPERVISOR"), async (req, res) => {
  try {
    const { name, goal, status, startDate, endDate } = req.body;
    const teamId = await getSprintTeamId(Number(req.params.id));
    if (teamId === null) return res.status(404).json({ error: "Sprint not found" });
    if (!(await canSuperviseTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }
    const updated = await prisma.sprint.update({
      where: { id: Number(req.params.id) },
      data: {
        ...(name !== undefined && { name }),
        ...(goal !== undefined && { goal }),
        ...(status !== undefined && { status }),
        ...(startDate !== undefined && { startDate: new Date(startDate) }),
        ...(endDate !== undefined && { endDate: new Date(endDate) }),
      },
    });
    res.json(updated);
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Sprint not found" });
    console.error("update sprint error:", err);
    res.status(500).json({ error: "Failed to update sprint" });
  }
});

// PATCH /api/sprints/:id/assign-task -> assign or remove a task (sprintId null = backlog)
router.patch("/:id/assign-task", requireRole("ADMIN", "SUPERVISOR"), async (req, res) => {
  try {
    const { taskId } = req.body;
    if (!taskId) return res.status(400).json({ error: "taskId is required" });
    const sprintId = req.params.id === "backlog" ? null : Number(req.params.id);

    // The task must be in a team the user supervises, and the sprint in that same team.
    const found = await getTaskWithTeam(Number(taskId));
    if (!found) return res.status(404).json({ error: "Task or sprint not found" });
    const taskTeamId = found.project.teamId;
    if (!(await canSuperviseTeam(req.user, taskTeamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }
    if (sprintId !== null && (await getSprintTeamId(sprintId)) !== taskTeamId) {
      return res.status(400).json({ error: "Sprint belongs to a different team" });
    }

    const task = await prisma.task.update({
      where: { id: Number(taskId) },
      data: { sprintId },
    });
    res.json(task);
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Task or sprint not found" });
    console.error("assign task to sprint error:", err);
    res.status(500).json({ error: "Failed to assign task to sprint" });
  }
});

// GET /api/sprints/:id/burndown -> ideal vs actual remaining story points by day
router.get("/:id/burndown", async (req, res) => {
  try {
    const sprint = await prisma.sprint.findUnique({
      where: { id: Number(req.params.id) },
      include: { tasks: true },
    });
    if (!sprint) return res.status(404).json({ error: "Sprint not found" });
    const teamId = await getSprintTeamId(sprint.id);
    if (!(await canAccessTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }

    const totalPoints = sprint.tasks.reduce((sum, t) => sum + (t.storyPoints || 1), 0);
    const start = new Date(sprint.startDate);
    const end = new Date(sprint.endDate);
    const totalDays = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));

    const series = [];
    for (let day = 0; day <= totalDays; day++) {
      const current = new Date(start.getTime() + day * 24 * 60 * 60 * 1000);
      const completedByDay = sprint.tasks
        .filter((t) => t.status === "DONE" && new Date(t.updatedAt) <= current)
        .reduce((sum, t) => sum + (t.storyPoints || 1), 0);

      series.push({
        day: `Day ${day}`,
        date: current.toISOString().slice(0, 10),
        ideal: Math.max(0, Math.round((totalPoints * (1 - day / totalDays)) * 10) / 10),
        actual: current <= new Date() ? Math.max(0, totalPoints - completedByDay) : null,
      });
    }

    res.json({ sprint, totalPoints, series });
  } catch (err) {
    console.error("burndown error:", err);
    res.status(500).json({ error: "Failed to compute burndown" });
  }
});

module.exports = router;
