const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const {
  canAccessTeam,
  canSuperviseTeam,
  accessibleTeamIds,
  getProjectTeamId,
  getTaskWithTeam,
} = require("../services/access");
const { buildBurndown } = require("../services/burndown");
const { cleanText, cleanDate, MAX_LENGTH } = require("../services/inputRules");

const SPRINT_STATUSES = ["PLANNED", "ACTIVE", "COMPLETED"];

// Check the sprint fields that were sent. Returns { data } or { error }.
// With required: true (creating), name and both dates must be there.
function checkSprintInput(body, { required }) {
  const data = {};
  if (required || body.name !== undefined) {
    const name = cleanText(body.name, { field: "name", max: MAX_LENGTH.name, required: true });
    if (name.error) return { error: name.error };
    data.name = name.value;
  }
  if (body.goal !== undefined) {
    const goal = cleanText(body.goal, { field: "goal", max: MAX_LENGTH.description });
    if (goal.error) return { error: goal.error };
    data.goal = goal.value;
  }
  for (const field of ["startDate", "endDate"]) {
    if (required || body[field] !== undefined) {
      const date = cleanDate(body[field], field);
      if (date.error) return { error: date.error };
      if (!date.value) return { error: `${field} is required` };
      data[field] = date.value;
    }
  }
  if (body.status !== undefined) {
    if (!SPRINT_STATUSES.includes(body.status)) return { error: "status must be PLANNED, ACTIVE or COMPLETED" };
    data.status = body.status;
  }
  return { data };
}

// Team that owns a sprint, or null if the sprint does not exist.
async function getSprintTeamId(sprintId) {
  const sprint = await prisma.sprint.findUnique({
    where: { id: sprintId },
    select: { project: { select: { teamId: true } } },
  });
  return sprint ? sprint.project.teamId : null;
}

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers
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
router.post("/", async (req, res) => {
  try {
    const { projectId } = req.body;
    if (!req.body.name || !projectId || !req.body.startDate || !req.body.endDate) {
      return res.status(400).json({ error: "name, projectId, startDate and endDate are required" });
    }
    const checked = checkSprintInput(req.body, { required: true });
    if (checked.error) return res.status(400).json({ error: checked.error });
    const teamId = await getProjectTeamId(Number(projectId));
    if (teamId === null) return res.status(404).json({ error: "Project not found" });
    if (!(await canSuperviseTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }
    const sprint = await prisma.sprint.create({
      data: {
        status: "PLANNED",
        ...checked.data,
        goal: checked.data.goal ?? null,
        projectId: Number(projectId),
      },
    });
    res.status(201).json(sprint);
  } catch (err) {
    console.error("create sprint error:", err);
    res.status(500).json({ error: "Failed to create sprint" });
  }
});

// PATCH /api/sprints/:id -> update sprint status/details
router.patch("/:id", async (req, res) => {
  try {
    const checked = checkSprintInput(req.body, { required: false });
    if (checked.error) return res.status(400).json({ error: checked.error });
    const teamId = await getSprintTeamId(Number(req.params.id));
    if (teamId === null) return res.status(404).json({ error: "Sprint not found" });
    if (!(await canSuperviseTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }
    const updated = await prisma.sprint.update({
      where: { id: Number(req.params.id) },
      data: checked.data,
    });
    res.json(updated);
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Sprint not found" });
    console.error("update sprint error:", err);
    res.status(500).json({ error: "Failed to update sprint" });
  }
});

// PATCH /api/sprints/:id/assign-task -> put a task in a sprint.
// PATCH /api/sprints/backlog/assign-task -> take it out again (sprintId null = backlog).
// "backlog" has its own route because ":id" only accepts numbers (see validateIds.js).
router.patch("/backlog/assign-task", (req, res) => assignTaskToSprint(req, res, null));
router.patch("/:id/assign-task", (req, res) => assignTaskToSprint(req, res, Number(req.params.id)));

async function assignTaskToSprint(req, res, sprintId) {
  try {
    const { taskId } = req.body;
    if (!taskId) return res.status(400).json({ error: "taskId is required" });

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
}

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

    const { totalPoints, series } = buildBurndown(sprint);
    res.json({ sprint, totalPoints, series });
  } catch (err) {
    console.error("burndown error:", err);
    res.status(500).json({ error: "Failed to compute burndown" });
  }
});

module.exports = router;
