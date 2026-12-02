// Shared authorization helpers for task-scoped actions.
// These answer "may this user act on this task?" based on team membership.
const prisma = require("../prisma/client");

// Load a task together with its project's teamId (or null if not found).
async function getTaskWithTeam(taskId) {
  return prisma.task.findUnique({
    where: { id: taskId },
    include: { project: { select: { teamId: true } } },
  });
}

// Is this user a SUPERVISOR (in-team role) of the given team?
async function isTeamSupervisor(userId, teamId) {
  const membership = await prisma.teamMember.findFirst({
    where: { userId, teamId, roleInTeam: "SUPERVISOR" },
  });
  return !!membership;
}

// The team ids where this user is an in-team SUPERVISOR.
async function supervisedTeamIds(userId) {
  const memberships = await prisma.teamMember.findMany({
    where: { userId, roleInTeam: "SUPERVISOR" },
    select: { teamId: true },
  });
  return memberships.map((m) => m.teamId);
}

// Every team the user belongs to (any in-team role).
async function memberTeamIds(userId) {
  const memberships = await prisma.teamMember.findMany({
    where: { userId },
    select: { teamId: true },
  });
  return memberships.map((m) => m.teamId);
}

module.exports = {
  getTaskWithTeam,
  isTeamSupervisor,
  supervisedTeamIds,
  memberTeamIds,
};
