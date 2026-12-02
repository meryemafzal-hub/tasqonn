// Task routes: list by project (with counts), create, view, update, delete.
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth, requireRole } = require("../middleware/auth");
const { runAllRulesForTask } = require("../services/anomalyService");

const router = express.Router();

router.use(requireAuth);

const VALID_STATUSES = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];
const VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

// GET /api/tasks?projectId=... → tasks with assignee + evidence/anomaly counts.
router.get("/", async (req, res) => {
  try {
    const projectId = req.query.projectId ? Number(req.query.projectId) : undefined;

    const tasks = await prisma.task.findMany({
      where: projectId ? { projectId } : undefined,
      include: {
        assignedTo: { select: { id: true, name: true } },
        _count: {
          select: {
            evidence: true,
            anomalies: { where: { resolved: false } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    // Flatten _count into friendlier field names for the frontend.
    const shaped = tasks.map(({ _count, ...task }) => ({
      ...task,
      evidenceCount: _count.evidence,
      unresolvedAnomalyCount: _count.anomalies,
    }));

    res.json(shaped);
  } catch (err) {
    console.error("list tasks error:", err);
    res.status(500).json({ error: "Failed to fetch tasks" });
  }
});

// POST /api/tasks → create a task (supervisors only).
router.post("/", requireRole("SUPERVISOR", "ADMIN"), async (req, res) => {
  try {
    const { title, description, priority, assignedToId, projectId, dueDate } = req.body;

    if (!title || !projectId) {
      return res.status(400).json({ error: "title and projectId are required" });
    }
    if (priority && !VALID_PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: "Invalid priority" });
    }

    const task = await prisma.task.create({
      data: {
        title,
        description: description || null,
        priority: priority || "MEDIUM",
        assignedToId: assignedToId ? Number(assignedToId) : null,
        projectId: Number(projectId),
        dueDate: dueDate ? new Date(dueDate) : null,
      },
      include: { assignedTo: { select: { id: true, name: true } } },
    });

    res.status(201).json(task);
  } catch (err) {
    if (err.code === "P2003") {
      return res.status(404).json({ error: "Project or user not found" });
    }
    console.error("create task error:", err);
    res.status(500).json({ error: "Failed to create task" });
  }
});

// GET /api/tasks/:id → full task detail.
router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        timeLogs: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { loggedAt: "desc" },
        },
        evidence: {
          include: { uploadedBy: { select: { id: true, name: true } } },
          orderBy: { uploadedAt: "desc" },
        },
        anomalies: { orderBy: { detectedAt: "desc" } },
        requiredSkills: { include: { skill: true } },
      },
    });

    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }
    res.json(task);
  } catch (err) {
    console.error("get task error:", err);
    res.status(500).json({ error: "Failed to fetch task" });
  }
});

// PATCH /api/tasks/:id → update fields.
// Rule: SUPERVISOR/ADMIN can change anything;
//       MEMBER can only change the status of tasks assigned to them.
router.patch("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }

    const isSupervisor = ["SUPERVISOR", "ADMIN"].includes(req.user.role);
    const sentKeys = Object.keys(req.body);

    if (!isSupervisor) {
      // Members: only their own task, and only the status field.
      if (task.assignedToId !== req.user.id) {
        return res.status(403).json({ error: "You can only update tasks assigned to you" });
      }
      const disallowed = sentKeys.filter((k) => k !== "status");
      if (disallowed.length > 0) {
        return res.status(403).json({ error: "Members can only change task status" });
      }
    }

    // Build the update object from whitelisted fields only.
    const data = {};
    if (sentKeys.includes("title")) data.title = req.body.title;
    if (sentKeys.includes("description")) data.description = req.body.description;
    if (sentKeys.includes("status")) {
      if (!VALID_STATUSES.includes(req.body.status)) {
        return res.status(400).json({ error: "Invalid status" });
      }
      data.status = req.body.status;
    }
    if (sentKeys.includes("priority")) {
      if (!VALID_PRIORITIES.includes(req.body.priority)) {
        return res.status(400).json({ error: "Invalid priority" });
      }
      data.priority = req.body.priority;
    }
    if (sentKeys.includes("assignedToId")) {
      data.assignedToId = req.body.assignedToId ? Number(req.body.assignedToId) : null;
    }
    if (sentKeys.includes("dueDate")) {
      data.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: "No valid fields to update" });
    }

    const updated = await prisma.task.update({
      where: { id },
      data,
      include: { assignedTo: { select: { id: true, name: true } } },
    });

    // Record a status change in the lightweight activity feed.
    if (data.status && data.status !== task.status) {
      const actor = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: { name: true },
      });
      const activity = await prisma.activityLog.create({
        data: {
          taskId: id,
          projectId: task.projectId,
          title: updated.title,
          action: `moved to ${data.status}`,
          actorName: actor?.name || "Someone",
        },
      });
      const io = req.app.get("io");
      if (io) io.emit("activity:new", activity);
    }

    // Anomaly rule: moving a task to DONE with no evidence raises a flag.
    if (data.status === "DONE") {
      await runAllRulesForTask(id);
    }

    res.json(updated);
  } catch (err) {
    console.error("update task error:", err);
    res.status(500).json({ error: "Failed to update task" });
  }
});

// DELETE /api/tasks/:id → supervisors only.
router.delete("/:id", requireRole("SUPERVISOR", "ADMIN"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    await prisma.task.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ error: "Task not found" });
    }
    console.error("delete task error:", err);
    res.status(500).json({ error: "Failed to delete task" });
  }
});

module.exports = router;
