// Everything that happens when a task changes column, in one place.
// Used by the task route (a person drags a card), the GitHub webhook and the automation rules.
const prisma = require("../prisma/client");
const { appendAudit } = require("./audit");
const { emitActivity } = require("./activityFeed");

// Write one TaskStatusChange row. fromStatus is null when the task has just been created.
async function recordStatusChange({ taskId, fromStatus, toStatus, changedById = null, source = "USER" }) {
  return prisma.taskStatusChange.create({
    data: { taskId, fromStatus, toStatus, changedById, source },
  });
}

// Move a task without a person dragging it (GitHub or an automation rule).
// Writes the history row, the activity feed entry and the audit entry.
// Returns the updated task, or null if the task was already in that column.
async function moveTaskBySystem({ taskId, toStatus, source, actorName, reason, io }) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task || task.status === toStatus) return null;

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: {
      status: toStatus,
      completedAt: toStatus === "DONE" ? new Date() : null,
    },
  });
  await recordStatusChange({ taskId, fromStatus: task.status, toStatus, source });

  const activity = await prisma.activityLog.create({
    data: {
      taskId,
      projectId: task.projectId,
      title: task.title,
      action: `moved to ${toStatus}`,
      actorName,
    },
  });
  await emitActivity(io, activity);
  await appendAudit({
    action: "task.status_changed",
    entity: "Task",
    entityId: taskId,
    payload: { from: task.status, to: toStatus, source, reason },
  });
  return updated;
}

module.exports = {
  recordStatusChange,
  moveTaskBySystem,
};
