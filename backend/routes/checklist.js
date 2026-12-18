// Checklist routes: add an item to a task, tick / untick or rename it, delete it.
// Items are listed with the task itself (GET /api/tasks/:id), so there is no list route.
const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { getTaskWithTeam, canAccessTeam, canSuperviseTeam } = require("../services/access");
const { checkItemText, canEditChecklist, nextPosition } = require("../services/checklist");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers

router.use(requireAuth);

// Load the task and decide whether this user may change its checklist.
// Returns { task } when allowed, or { status, error } to send back.
async function checkEditRights(user, taskId) {
  const task = await getTaskWithTeam(taskId);
  if (!task) return { status: 404, error: "Task not found" };
  const teamId = task.project.teamId;
  if (!(await canAccessTeam(user, teamId))) return { status: 403, error: "Forbidden: not your team" };
  const isSupervisor = await canSuperviseTeam(user, teamId);
  if (!canEditChecklist({ isSupervisor, userId: user.id, assigneeId: task.assignedToId })) {
    return { status: 403, error: "Only the assignee or a supervisor can change the checklist" };
  }
  return { task };
}

// POST /api/checklist { taskId, text } → add an item at the end.
router.post("/", async (req, res) => {
  try {
    const taskId = Number(req.body.taskId);
    const checked = checkItemText(req.body.text);
    if (!taskId) return res.status(400).json({ error: "taskId is required" });
    if (checked.error) return res.status(400).json({ error: checked.error });

    const rights = await checkEditRights(req.user, taskId);
    if (rights.error) return res.status(rights.status).json({ error: rights.error });

    const existing = await prisma.checklistItem.findMany({ where: { taskId }, select: { position: true } });
    const item = await prisma.checklistItem.create({
      data: { taskId, text: checked.text, position: nextPosition(existing) },
    });
    res.status(201).json(item);
  } catch (err) {
    console.error("create checklist item error:", err);
    res.status(500).json({ error: "Failed to add checklist item" });
  }
});

// PATCH /api/checklist/:id { done?, text? } → tick / untick, or rename.
router.patch("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const item = await prisma.checklistItem.findUnique({ where: { id } });
    if (!item) return res.status(404).json({ error: "Checklist item not found" });

    const rights = await checkEditRights(req.user, item.taskId);
    if (rights.error) return res.status(rights.status).json({ error: rights.error });

    const data = {};
    if (req.body.done !== undefined) {
      if (typeof req.body.done !== "boolean") return res.status(400).json({ error: "done must be true or false" });
      data.done = req.body.done;
      data.doneAt = req.body.done ? new Date() : null;
    }
    if (req.body.text !== undefined) {
      const checked = checkItemText(req.body.text);
      if (checked.error) return res.status(400).json({ error: checked.error });
      data.text = checked.text;
    }
    if (Object.keys(data).length === 0) return res.status(400).json({ error: "Nothing to update" });

    const updated = await prisma.checklistItem.update({ where: { id }, data });
    res.json(updated);
  } catch (err) {
    console.error("update checklist item error:", err);
    res.status(500).json({ error: "Failed to update checklist item" });
  }
});

// DELETE /api/checklist/:id → remove an item.
router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const item = await prisma.checklistItem.findUnique({ where: { id } });
    if (!item) return res.status(404).json({ error: "Checklist item not found" });

    const rights = await checkEditRights(req.user, item.taskId);
    if (rights.error) return res.status(rights.status).json({ error: rights.error });

    await prisma.checklistItem.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    console.error("delete checklist item error:", err);
    res.status(500).json({ error: "Failed to delete checklist item" });
  }
});

module.exports = router;
