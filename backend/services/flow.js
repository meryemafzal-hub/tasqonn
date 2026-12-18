// Flow metrics (cycle time, lead time, time per column, cumulative flow) as pure functions.
// No database here, so everything can be unit-tested and reused by eval/.
//
// Input is a task's TaskStatusChange rows: { fromStatus, toStatus, changedAt }.
// The first row of a task has fromStatus null (written when the task is created).
// Tasks created before status history existed have no such row; for them we return null
// instead of guessing, so no number in the app is made up.

const HOUR_MS = 60 * 60 * 1000;
const STATUSES = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];
const OPEN_STATUSES = ["TODO", "IN_PROGRESS", "IN_REVIEW"];

const round2 = (n) => Math.round(n * 100) / 100;

function sortByTime(changes) {
  return [...changes].sort((a, b) => new Date(a.changedAt) - new Date(b.changedAt));
}

// Do we have the task's whole story, starting from its creation?
function hasFullHistory(changes) {
  return changes.some((c) => c.fromStatus === null);
}

// Hours spent in each open column. The current column counts up to `now`.
// Time spent in DONE is not counted: it says nothing about how the work went.
function hoursInStatus(changes, now = new Date()) {
  const totals = { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0 };
  const sorted = sortByTime(changes);
  sorted.forEach((change, i) => {
    if (change.toStatus === "DONE") return;
    const start = new Date(change.changedAt);
    const end = i + 1 < sorted.length ? new Date(sorted[i + 1].changedAt) : now;
    totals[change.toStatus] += Math.max(0, end - start) / HOUR_MS;
  });
  for (const s of OPEN_STATUSES) totals[s] = round2(totals[s]);
  return totals;
}

// Lead time: created -> DONE. Cycle time: first time it left To Do -> DONE.
// Both are null while the task is not DONE. Returns null without a full history.
function flowTimes(changes, now = new Date()) {
  if (!hasFullHistory(changes)) return null;
  const sorted = sortByTime(changes);
  const last = sorted[sorted.length - 1];
  const created = new Date(sorted[0].changedAt);
  const isDone = last.toStatus === "DONE";
  const doneAt = isDone ? new Date(last.changedAt) : null;
  const started = sorted.find((c) => c.fromStatus !== null && c.toStatus !== "TODO");

  return {
    leadHours: doneAt ? round2((doneAt - created) / HOUR_MS) : null,
    cycleHours: doneAt && started ? round2((doneAt - new Date(started.changedAt)) / HOUR_MS) : null,
    hoursInStatus: hoursInStatus(sorted, now),
    currentStatus: last.toStatus,
    hoursInCurrentStatus: round2((now - new Date(last.changedAt)) / HOUR_MS),
  };
}

// Minutes the task spent In Progress (used by the SPEED_ANOMALY rule). Null without full history.
function minutesInProgress(changes, now = new Date()) {
  if (!hasFullHistory(changes)) return null;
  return round2(hoursInStatus(changes, now).IN_PROGRESS * 60);
}

const average = (list) => (list.length ? round2(list.reduce((s, n) => s + n, 0) / list.length) : null);

// Project-level summary. `tasks` = [{ id, title, status, statusChanges }].
function summarizeFlow(tasks, now = new Date()) {
  const measured = tasks
    .map((t) => ({ task: t, flow: flowTimes(t.statusChanges || [], now) }))
    .filter((m) => m.flow !== null);

  const finished = measured.filter((m) => m.flow.leadHours !== null);
  const avgHoursInStatus = {};
  for (const s of OPEN_STATUSES) {
    // Only tasks that actually entered this column count towards its average.
    const visited = measured.filter((m) => (m.task.statusChanges || []).some((c) => c.toStatus === s));
    avgHoursInStatus[s] = average(visited.map((m) => m.flow.hoursInStatus[s]));
  }

  // Open tasks that have been sitting in their current column the longest.
  const stuck = measured
    .filter((m) => OPEN_STATUSES.includes(m.flow.currentStatus))
    .sort((a, b) => b.flow.hoursInCurrentStatus - a.flow.hoursInCurrentStatus)
    .slice(0, 5)
    .map((m) => ({
      taskId: m.task.id,
      title: m.task.title,
      status: m.flow.currentStatus,
      hours: m.flow.hoursInCurrentStatus,
    }));

  return {
    tasksTotal: tasks.length,
    tasksMeasured: measured.length, // tasks with a full history
    tasksFinished: finished.length,
    avgLeadHours: average(finished.map((m) => m.flow.leadHours)),
    avgCycleHours: average(finished.map((m) => m.flow.cycleHours).filter((h) => h !== null)),
    avgHoursInStatus,
    stuck,
  };
}

// The task's column at a moment in time, or null if it did not exist yet.
function statusAt(changes, time) {
  let status = null;
  for (const c of sortByTime(changes)) {
    if (new Date(c.changedAt) > new Date(time)) break;
    status = c.toStatus;
  }
  return status;
}

// Count tasks per column, in the shape of a StatusSnapshot row.
function countByStatus(statuses) {
  const count = (s) => statuses.filter((x) => x === s).length;
  return { todo: count("TODO"), inProgress: count("IN_PROGRESS"), inReview: count("IN_REVIEW"), done: count("DONE") };
}

// StatusSnapshot rows -> chart series, oldest first. Missing days are left out, not invented.
function cumulativeFlowSeries(snapshots) {
  return [...snapshots]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map(({ date, todo, inProgress, inReview, done }) => ({ date, todo, inProgress, inReview, done }));
}

module.exports = {
  STATUSES,
  hasFullHistory,
  hoursInStatus,
  flowTimes,
  minutesInProgress,
  summarizeFlow,
  statusAt,
  countByStatus,
  cumulativeFlowSeries,
};
