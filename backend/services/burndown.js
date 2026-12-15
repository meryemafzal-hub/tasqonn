// Burndown maths as a pure function (no database), so it can be unit-tested.
const DAY_MS = 24 * 60 * 60 * 1000;

// When was this task finished? Tasks closed before `completedAt` existed fall back to updatedAt.
function finishedAt(task) {
  return new Date(task.completedAt || task.updatedAt);
}

// Ideal vs actual remaining story points for every day of the sprint.
// `actual` is null for days that have not happened yet.
function buildBurndown({ startDate, endDate, tasks }, now = new Date()) {
  const points = (list) => list.reduce((sum, t) => sum + (t.storyPoints || 1), 0);
  const totalPoints = points(tasks);
  const start = new Date(startDate);
  const totalDays = Math.max(1, Math.ceil((new Date(endDate) - start) / DAY_MS));

  const series = [];
  for (let day = 0; day <= totalDays; day++) {
    const current = new Date(start.getTime() + day * DAY_MS);
    const done = tasks.filter((t) => t.status === "DONE" && finishedAt(t) <= current);
    series.push({
      day: `Day ${day}`,
      date: current.toISOString().slice(0, 10),
      ideal: Math.max(0, Math.round(totalPoints * (1 - day / totalDays) * 10) / 10),
      actual: current <= now ? totalPoints - points(done) : null,
    });
  }
  return { totalPoints, series };
}

module.exports = { buildBurndown };
