// Task routes: list by project (with counts), create, view, update, delete.
const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { runAllRulesForTask, checkBulkClosure } = require("../services/anomalyService");
const { verifyTaskGithub } = require("../services/githubVerification");
const { enqueue } = require("../services/jobQueue");
const { appendAudit } = require("../services/audit");
const { COUNTED_EVIDENCE } = require("../services/evidenceRules");
const { emitActivity } = require("../services/activityFeed");
const { notify } = require("../services/notifications");
const { recordStatusChange } = require("../services/taskStatus");
const { flowTimes } = require("../services/flow");
const { notifyReviewersOnReview } = require("../services/automation");
const { checklistProgress } = require("../services/checklist");
const { flattenLabels } = require("../services/labels");
const { cleanText, cleanDate, MAX_LENGTH } = require("../services/inputRules");
const {
  getTaskWithTeam,
  canAccessTeam,
  canSuperviseTeam,
  accessibleTeamIds,
  getProjectTeamId,
} = require("../services/access");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers

router.use(requireAuth);

// Is this user a member (any in-team role) of the team?
async function isTeamMember(userId, teamId) {
  const m = await prisma.teamMember.findFirst({ where: { userId, teamId } });
  return !!m;
}

const VALID_STATUSES = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];
const VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

// Story points must be a whole number from 1 to 100.
function isValidStoryPoints(value) {
  return Number.isInteger(value) && value >= 1 && value <= 100;
}

// GET /api/tasks?projectId=... → tasks with assignee + evidence/anomaly counts.
router.get("/", async (req, res) => {
  try {
    const projectId = req.query.projectId ? Number(req.query.projectId) : undefined;

    // One project: the user must belong to its team. No project: only tasks of the user's teams.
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

    const tasks = await prisma.task.findMany({
      where,
      include: {
        assignedTo: { select: { id: true, name: true } },
        checklistItems: { select: { done: true } },
        labels: { include: { label: true } },
        _count: {
          select: {
            evidence: { where: COUNTED_EVIDENCE },
            anomalies: { where: { resolved: false } },
            comments: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    // Flatten _count into friendlier field names for the frontend.
    const shaped = tasks.map(({ _count, checklistItems, labels, ...task }) => ({
      ...task,
      labels: flattenLabels(labels), // [{ id, name, color }]
      evidenceCount: _count.evidence,
      unresolvedAnomalyCount: _count.anomalies,
      commentCount: _count.comments,
      checklist: checklistProgress(checklistItems), // { done, total } for the card
    }));

    res.json(shaped);
  } catch (err) {
    console.error("list tasks error:", err);
    res.status(500).json({ error: "Failed to fetch tasks" });
  }
});

// GET /api/tasks/mine?scope=open|all → every task assigned to me, across all my teams.
// "open" (the default) leaves out DONE tasks. Defined before "/:id" so "mine" is not read as an id.
router.get("/mine", async (req, res) => {
  try {
    const teamIds = await accessibleTeamIds(req.user);
    const where = { assignedToId: req.user.id };
    // Only teams I still belong to: a task from a team I left stays hidden.
    if (teamIds) where.project = { teamId: { in: teamIds } };
    if (req.query.scope !== "all") where.status = { not: "DONE" };

    const tasks = await prisma.task.findMany({
      where,
      include: {
        project: { select: { id: true, name: true, team: { select: { id: true, name: true } } } },
        _count: { select: { anomalies: { where: { resolved: false } } } },
      },
      // Tasks with a due date first (soonest first), then the rest.
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    });

    res.json(tasks.map(({ _count, ...task }) => ({ ...task, unresolvedAnomalyCount: _count.anomalies })));
  } catch (err) {
    console.error("my tasks error:", err);
    res.status(500).json({ error: "Failed to fetch your tasks" });
  }
});

// POST /api/tasks → create a task (supervisors of the project's team only).
router.post("/", async (req, res) => {
  try {
    const { priority, storyPoints, assignedToId, projectId } = req.body;

    if (!req.body.title || !projectId) {
      return res.status(400).json({ error: "title and projectId are required" });
    }
    const title = cleanText(req.body.title, { field: "title", max: MAX_LENGTH.title, required: true });
    const description = cleanText(req.body.description, { field: "description", max: MAX_LENGTH.description });
    const dueDate = cleanDate(req.body.dueDate, "dueDate");
    const invalid = title.error || description.error || dueDate.error;
    if (invalid) return res.status(400).json({ error: invalid });
    if (priority && !VALID_PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: "Invalid priority" });
    }
    if (storyPoints !== undefined && !isValidStoryPoints(storyPoints)) {
      return res.status(400).json({ error: "storyPoints must be a whole number from 1 to 100" });
    }

    const teamId = await getProjectTeamId(Number(projectId));
    if (teamId === null) return res.status(404).json({ error: "Project not found" });
    if (!(await canSuperviseTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Only a supervisor of this team can create tasks" });
    }
    if (assignedToId && !(await isTeamMember(Number(assignedToId), teamId))) {
      return res.status(400).json({ error: "Assignee must be a member of the project's team" });
    }

    const task = await prisma.task.create({
      data: {
        title: title.value,
        description: description.value,
        priority: priority || "MEDIUM",
        storyPoints: storyPoints ?? 1,
        assignedToId: assignedToId ? Number(assignedToId) : null,
        assignedAt: assignedToId ? new Date() : null,
        projectId: Number(projectId),
        dueDate: dueDate.value,
      },
      include: { assignedTo: { select: { id: true, name: true } } },
    });
    // The first history row: cycle and lead time are measured from here.
    await recordStatusChange({ taskId: task.id, fromStatus: null, toStatus: task.status, changedById: req.user.id });

    await notify({
      userIds: [task.assignedToId],
      actorId: req.user.id,
      type: "TASK_ASSIGNED",
      message: `You were assigned "${task.title}"`,
      taskId: task.id,
      projectId: task.projectId,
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
        project: { select: { teamId: true } },
        statusChanges: { orderBy: { changedAt: "asc" } },
        comments: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: "asc" },
        },
        checklistItems: { orderBy: { position: "asc" } },
        labels: { include: { label: true } },
      },
    });

    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }
    if (!(await canAccessTeam(req.user, task.project.teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }
    // flow is null for tasks created before status history was recorded.
    res.json({ ...task, labels: flattenLabels(task.labels), flow: flowTimes(task.statusChanges) });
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

    const task = await getTaskWithTeam(id);
    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }
    const teamId = task.project.teamId;

    // Supervisor powers apply only inside teams the user actually supervises.
    const isSupervisor = await canSuperviseTeam(req.user, teamId);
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

    // Optional per-project policy: no evidence, no DONE. Rejected files do not count.
    if (req.body.status === "DONE" && task.status !== "DONE" && task.project.enforceEvidence) {
      const evidenceCount = await prisma.evidenceFile.count({ where: { taskId: id, ...COUNTED_EVIDENCE } });
      if (evidenceCount === 0) {
        return res.status(400).json({ error: "This project requires evidence (not rejected) before a task can be marked DONE" });
      }
    }

    // Build the update object from whitelisted fields only.
    const data = {};
    if (sentKeys.includes("title")) {
      const title = cleanText(req.body.title, { field: "title", max: MAX_LENGTH.title, required: true });
      if (title.error) return res.status(400).json({ error: title.error });
      data.title = title.value;
    }
    if (sentKeys.includes("description")) {
      const description = cleanText(req.body.description, { field: "description", max: MAX_LENGTH.description });
      if (description.error) return res.status(400).json({ error: description.error });
      data.description = description.value;
    }
    if (sentKeys.includes("status")) {
      if (!VALID_STATUSES.includes(req.body.status)) {
        return res.status(400).json({ error: "Invalid status" });
      }
      data.status = req.body.status;
      // Remember the real completion time: updatedAt changes on every later edit.
      if (data.status === "DONE" && task.status !== "DONE") data.completedAt = new Date();
      if (data.status !== "DONE") data.completedAt = null;
    }
    if (sentKeys.includes("priority")) {
      if (!VALID_PRIORITIES.includes(req.body.priority)) {
        return res.status(400).json({ error: "Invalid priority" });
      }
      data.priority = req.body.priority;
    }
    if (sentKeys.includes("storyPoints")) {
      if (!isValidStoryPoints(req.body.storyPoints)) {
        return res.status(400).json({ error: "storyPoints must be a whole number from 1 to 100" });
      }
      data.storyPoints = req.body.storyPoints;
    }
    if (sentKeys.includes("assignedToId")) {
      data.assignedToId = req.body.assignedToId ? Number(req.body.assignedToId) : null;
      if (data.assignedToId && !(await isTeamMember(data.assignedToId, teamId))) {
        return res.status(400).json({ error: "Assignee must be a member of the project's team" });
      }
      // Restart the clock only when the assignee really changes (used by IDLE_MEMBER).
      if (data.assignedToId !== task.assignedToId) data.assignedAt = data.assignedToId ? new Date() : null;
    }
    if (sentKeys.includes("dueDate")) {
      const dueDate = cleanDate(req.body.dueDate, "dueDate");
      if (dueDate.error) return res.status(400).json({ error: dueDate.error });
      data.dueDate = dueDate.value;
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
      await recordStatusChange({ taskId: id, fromStatus: task.status, toStatus: data.status, changedById: req.user.id });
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
      await emitActivity(req.app.get("io"), activity);
      await appendAudit({
        actorId: req.user.id,
        action: "task.status_changed",
        entity: "Task",
        entityId: id,
        payload: { from: task.status, to: data.status },
      });
      if (data.status === "IN_REVIEW") await notifyReviewersOnReview({ task: updated, actorId: req.user.id });
    }

    // Reassigning a task changes who may close its flags, so keep a record of it.
    if (data.assignedToId !== undefined && data.assignedToId !== task.assignedToId) {
      await appendAudit({
        actorId: req.user.id,
        action: "task.reassigned",
        entity: "Task",
        entityId: id,
        payload: { from: task.assignedToId, to: data.assignedToId },
      });
      await notify({
        userIds: [data.assignedToId],
        actorId: req.user.id,
        type: "TASK_ASSIGNED",
        message: `You were assigned "${updated.title}"`,
        taskId: updated.id,
        projectId: updated.projectId,
      });
    }

    // Anomaly rules: moving a task to DONE is checked straight away (cheap rules),
    // while GitHub verification runs in the background.
    if (data.status === "DONE") {
      await runAllRulesForTask(id);
      const actor = await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, name: true } });
      if (actor) await checkBulkClosure(id, actor);
      enqueue("verify-github", () => verifyTaskGithub(id));
    }

    res.json(updated);
  } catch (err) {
    console.error("update task error:", err);
    res.status(500).json({ error: "Failed to update task" });
  }
});

// DELETE /api/tasks/:id → supervisors of the task's team only.
router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const task = await getTaskWithTeam(id);
    if (!task) return res.status(404).json({ error: "Task not found" });
    if (!(await canSuperviseTeam(req.user, task.project.teamId))) {
      return res.status(403).json({ error: "Only a supervisor of this team can delete tasks" });
    }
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
