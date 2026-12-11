// Push an activity entry only to the sockets of the project's own team.
const { getProjectTeamId } = require("./access");

async function emitActivity(io, activity) {
  if (!io) return;
  const teamId = await getProjectTeamId(activity.projectId);
  if (teamId) io.to(`team:${teamId}`).emit("activity:new", activity);
}

module.exports = { emitActivity };
