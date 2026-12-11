// Shared authorization helpers for task-scoped actions.
// These answer "may this user act on this task?" based on team membership.
const prisma = require("../prisma/client");

// Load a task together with its project's teamId (or null if not found).
async function getTaskWithTeam(taskId) {
  return prisma.task.findUnique({
    where: { id: taskId },
    include: { project: { select: { teamId: true, enforceEvidence: true } } },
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

// ---- Team-scoped checks used by every route ----
// A global ADMIN may act on any team. Everyone else must belong to the team.

// May this user view data that belongs to the team?
async function canAccessTeam(user, teamId) {
  if (user.role === "ADMIN") return true;
  const membership = await prisma.teamMember.findFirst({
    where: { userId: user.id, teamId },
  });
  return !!membership;
}

// May this user change data / review evidence for the team?
async function canSuperviseTeam(user, teamId) {
  if (user.role === "ADMIN") return true;
  return isTeamSupervisor(user.id, teamId);
}

// Team ids the user may see, or null for ADMIN (meaning "no restriction").
async function accessibleTeamIds(user) {
  if (user.role === "ADMIN") return null;
  return memberTeamIds(user.id);
}

// Look up a project's teamId (null if the project does not exist).
async function getProjectTeamId(projectId) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { teamId: true },
  });
  return project ? project.teamId : null;
}

module.exports = {
  getTaskWithTeam,
  isTeamSupervisor,
  supervisedTeamIds,
  memberTeamIds,
  canAccessTeam,
  canSuperviseTeam,
  accessibleTeamIds,
  getProjectTeamId,
};
