// In-app notifications: saved in the database and pushed live to the bell in the header.
const DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------- pure helpers

// Who should be told? Everyone in the list once, except the person who did the action
// and empty values (for example a task with no assignee).
function pickRecipients(userIds, actorId = null) {
  return [...new Set(userIds)].filter((id) => id != null && id !== actorId);
}

// Is the deadline today or within the next 24 hours?
// Due dates are stored as midnight, so "up to 24h ago" means the due day is still running.
function isDueSoon(dueDate, now = new Date()) {
  if (!dueDate) return false;
  const left = new Date(dueDate) - now;
  return left > -DAY_MS && left <= DAY_MS;
}

// ------------------------------------------------------------ database wrappers

let io = null; // set once by server.js; stays null in scripts such as the seed
function setIo(server) {
  io = server;
}

// Save one notification per recipient and push it to their open browser tabs.
// A failed notification must never break the action that caused it.
async function notify({ userIds, actorId = null, type, message, taskId = null, projectId = null }) {
  try {
    const prisma = require("../prisma/client");
    for (const userId of pickRecipients(userIds, actorId)) {
      const saved = await prisma.notification.create({
        data: { userId, type, message, taskId, projectId },
      });
      if (io) io.to(`user:${userId}`).emit("notification:new", saved);
    }
  } catch (err) {
    console.error("notify failed:", err.message);
  }
}

// The people who can review something in this team, not counting `exceptId`.
// If the team has no other supervisor, the admins are the reviewers.
async function reviewerIds(teamId, exceptId = null) {
  const prisma = require("../prisma/client");
  const supervisors = await prisma.teamMember.findMany({
    where: { teamId, roleInTeam: "SUPERVISOR" },
    select: { userId: true },
  });
  const ids = pickRecipients(supervisors.map((s) => s.userId), exceptId);
  if (ids.length > 0) return ids;

  const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  return pickRecipients(admins.map((a) => a.id), exceptId);
}

// Run every hour by cronService. The date is part of the message, so each deadline is
// announced once, and again only if the due date is changed.
async function notifyDueSoon(now = new Date()) {
  const prisma = require("../prisma/client");
  const tasks = await prisma.task.findMany({
    where: { status: { not: "DONE" }, assignedToId: { not: null }, dueDate: { not: null } },
    select: { id: true, title: true, projectId: true, assignedToId: true, dueDate: true },
  });
  for (const t of tasks.filter((task) => isDueSoon(task.dueDate, now))) {
    const message = `"${t.title}" is due on ${t.dueDate.toISOString().slice(0, 10)}`;
    const already = await prisma.notification.findFirst({
      where: { userId: t.assignedToId, taskId: t.id, type: "DUE_SOON", message },
    });
    if (already) continue;
    await notify({ userIds: [t.assignedToId], type: "DUE_SOON", message, taskId: t.id, projectId: t.projectId });
  }
}

module.exports = { pickRecipients, isDueSoon, setIo, notify, reviewerIds, notifyDueSoon };
