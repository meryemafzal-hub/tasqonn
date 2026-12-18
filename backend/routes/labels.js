// Label routes: a project's labels, and which labels a task carries.
// Anyone in the team can see labels; only a supervisor of the team can change them,
// the same rule as for every other task field except status.
const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { canAccessTeam, canSuperviseTeam, getProjectTeamId, getTaskWithTeam } = require("../services/access");
const { checkLabelInput, checkTaskLabelIds, flattenLabels } = require("../services/labels");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers

router.use(requireAuth);

// Prisma's error code for breaking a unique rule (here: two labels with the same name in a project).
const UNIQUE_BROKEN = "P2002";

// GET /api/labels?projectId=... → the project's labels, sorted by name.
router.get("/", async (req, res) => {
  try {
    const projectId = Number(req.query.projectId);
    if (!projectId) return res.status(400).json({ error: "projectId is required" });
    const teamId = await getProjectTeamId(projectId);
    if (teamId === null) return res.status(404).json({ error: "Project not found" });
    if (!(await canAccessTeam(req.user, teamId))) return res.status(403).json({ error: "Forbidden: not your team" });

    const labels = await prisma.label.findMany({ where: { projectId }, orderBy: { name: "asc" } });
    res.json(labels);
  } catch (err) {
    console.error("list labels error:", err);
    res.status(500).json({ error: "Failed to fetch labels" });
  }
});

// POST /api/labels { projectId, name, color } → create a label (team supervisors).
router.post("/", async (req, res) => {
  try {
    const projectId = Number(req.body.projectId);
    const checked = checkLabelInput(req.body);
    if (!projectId) return res.status(400).json({ error: "projectId is required" });
    if (checked.error) return res.status(400).json({ error: checked.error });

    const teamId = await getProjectTeamId(projectId);
    if (teamId === null) return res.status(404).json({ error: "Project not found" });
    if (!(await canSuperviseTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Only a supervisor of this team can create labels" });
    }

    const label = await prisma.label.create({ data: { projectId, ...checked.value } });
    res.status(201).json(label);
  } catch (err) {
    if (err.code === UNIQUE_BROKEN) return res.status(409).json({ error: "This project already has a label with that name" });
    console.error("create label error:", err);
    res.status(500).json({ error: "Failed to create label" });
  }
});

// Load a label and check that the user supervises its team. Returns { label } or { status, error }.
async function loadLabelForSupervisor(user, id) {
  const label = await prisma.label.findUnique({ where: { id } });
  if (!label) return { status: 404, error: "Label not found" };
  const teamId = await getProjectTeamId(label.projectId);
  if (!(await canSuperviseTeam(user, teamId))) {
    return { status: 403, error: "Only a supervisor of this team can change labels" };
  }
  return { label };
}

// PATCH /api/labels/:id { name?, color? } → rename or recolour.
router.patch("/:id", async (req, res) => {
  try {
    const found = await loadLabelForSupervisor(req.user, Number(req.params.id));
    if (found.error) return res.status(found.status).json({ error: found.error });
    const checked = checkLabelInput(req.body, { partial: true });
    if (checked.error) return res.status(400).json({ error: checked.error });

    const label = await prisma.label.update({ where: { id: found.label.id }, data: checked.value });
    res.json(label);
  } catch (err) {
    if (err.code === UNIQUE_BROKEN) return res.status(409).json({ error: "This project already has a label with that name" });
    console.error("update label error:", err);
    res.status(500).json({ error: "Failed to update label" });
  }
});

// DELETE /api/labels/:id → delete a label; it disappears from every task.
router.delete("/:id", async (req, res) => {
  try {
    const found = await loadLabelForSupervisor(req.user, Number(req.params.id));
    if (found.error) return res.status(found.status).json({ error: found.error });

    await prisma.label.delete({ where: { id: found.label.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error("delete label error:", err);
    res.status(500).json({ error: "Failed to delete label" });
  }
});

// PUT /api/labels/task/:taskId { labelIds: [...] } → set exactly these labels on the task.
router.put("/task/:taskId", async (req, res) => {
  try {
    const taskId = Number(req.params.taskId);
    const task = await getTaskWithTeam(taskId);
    if (!task) return res.status(404).json({ error: "Task not found" });
    if (!(await canSuperviseTeam(req.user, task.project.teamId))) {
      return res.status(403).json({ error: "Only a supervisor of this team can change a task's labels" });
    }

    const projectLabels = await prisma.label.findMany({ where: { projectId: task.projectId }, select: { id: true } });
    const checked = checkTaskLabelIds(req.body.labelIds, projectLabels.map((l) => l.id));
    if (checked.error) return res.status(400).json({ error: checked.error });

    // Replace the whole set in one transaction, so a task is never left half-labelled.
    await prisma.$transaction([
      prisma.taskLabel.deleteMany({ where: { taskId } }),
      prisma.taskLabel.createMany({ data: checked.ids.map((labelId) => ({ taskId, labelId })) }),
    ]);

    const rows = await prisma.taskLabel.findMany({ where: { taskId }, include: { label: true } });
    res.json(flattenLabels(rows));
  } catch (err) {
    console.error("set task labels error:", err);
    res.status(500).json({ error: "Failed to set task labels" });
  }
});

module.exports = router;
