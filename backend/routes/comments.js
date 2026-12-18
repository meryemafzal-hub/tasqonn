// Comment routes: add a comment to a task, delete one. Comments are listed with the task
// itself (GET /api/tasks/:id), so there is no separate list route.
const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { appendAudit } = require("../services/audit");
const { notify } = require("../services/notifications");
const { getTaskWithTeam, canAccessTeam, canSuperviseTeam } = require("../services/access");
const { checkCommentText, commentRecipients, canDeleteComment, previewText } = require("../services/comments");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers

router.use(requireAuth);

// POST /api/comments { taskId, text } → anyone in the task's team may comment.
router.post("/", async (req, res) => {
  try {
    const taskId = Number(req.body.taskId);
    const checked = checkCommentText(req.body.text);
    if (!taskId) return res.status(400).json({ error: "taskId is required" });
    if (checked.error) return res.status(400).json({ error: checked.error });

    const task = await getTaskWithTeam(taskId);
    if (!task) return res.status(404).json({ error: "Task not found" });
    if (!(await canAccessTeam(req.user, task.project.teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }

    // Read the earlier commenters before saving, for the notification below.
    const earlier = await prisma.comment.findMany({
      where: { taskId },
      select: { userId: true },
      distinct: ["userId"],
    });

    const comment = await prisma.comment.create({
      data: { taskId, userId: req.user.id, text: checked.text },
      include: { user: { select: { id: true, name: true } } },
    });

    await appendAudit({
      actorId: req.user.id,
      action: "comment.created",
      entity: "Comment",
      entityId: comment.id,
      payload: { taskId },
    });

    await notify({
      userIds: commentRecipients({
        assigneeId: task.assignedToId,
        earlierCommenterIds: earlier.map((c) => c.userId),
        authorId: req.user.id,
      }),
      actorId: req.user.id,
      type: "TASK_COMMENT",
      message: `${comment.user.name} commented on "${task.title}": ${previewText(checked.text)}`,
      taskId,
      projectId: task.projectId,
    });

    res.status(201).json(comment);
  } catch (err) {
    console.error("create comment error:", err);
    res.status(500).json({ error: "Failed to add comment" });
  }
});

// DELETE /api/comments/:id → the author, or a supervisor of the task's team.
router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const comment = await prisma.comment.findUnique({ where: { id } });
    if (!comment) return res.status(404).json({ error: "Comment not found" });

    const task = await getTaskWithTeam(comment.taskId);
    const teamId = task.project.teamId;
    if (!(await canAccessTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }
    const isSupervisor = await canSuperviseTeam(req.user, teamId);
    if (!canDeleteComment({ commentAuthorId: comment.userId, userId: req.user.id, isSupervisor })) {
      return res.status(403).json({ error: "You can only delete your own comments" });
    }

    await prisma.comment.delete({ where: { id } });

    // The text goes into the audit log, so a deleted comment can still be checked later.
    await appendAudit({
      actorId: req.user.id,
      action: "comment.deleted",
      entity: "Comment",
      entityId: id,
      payload: { taskId: comment.taskId, authorId: comment.userId, text: comment.text },
    });

    res.json({ ok: true });
  } catch (err) {
    console.error("delete comment error:", err);
    res.status(500).json({ error: "Failed to delete comment" });
  }
});

module.exports = router;
