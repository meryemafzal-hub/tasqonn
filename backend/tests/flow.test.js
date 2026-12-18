const test = require("node:test");
const assert = require("node:assert");
const {
  hoursInStatus,
  flowTimes,
  minutesInProgress,
  summarizeFlow,
  statusAt,
  countByStatus,
  cumulativeFlowSeries,
} = require("../services/flow");
const { ruleSpeed } = require("../services/rules");

const t0 = new Date("2026-03-10T09:00:00Z");
const at = (hours) => new Date(t0.getTime() + hours * 3600 * 1000);
const change = (fromStatus, toStatus, hours) => ({ fromStatus, toStatus, changedAt: at(hours) });

// Created, started after 2h, review after 10h, done after 12h.
const finished = [
  change(null, "TODO", 0),
  change("TODO", "IN_PROGRESS", 2),
  change("IN_PROGRESS", "IN_REVIEW", 10),
  change("IN_REVIEW", "DONE", 12),
];

test("hours per column add up, DONE time is not counted", () => {
  assert.deepStrictEqual(hoursInStatus(finished, at(100)), { TODO: 2, IN_PROGRESS: 8, IN_REVIEW: 2 });
});

test("the current column keeps counting until now", () => {
  const open = finished.slice(0, 2);
  assert.strictEqual(hoursInStatus(open, at(5)).IN_PROGRESS, 3);
  assert.strictEqual(flowTimes(open, at(5)).hoursInCurrentStatus, 3);
});

test("lead time starts at creation, cycle time when work starts", () => {
  const flow = flowTimes(finished, at(20));
  assert.strictEqual(flow.leadHours, 12);
  assert.strictEqual(flow.cycleHours, 10);
  assert.strictEqual(flow.currentStatus, "DONE");
});

test("open tasks have no lead or cycle time yet", () => {
  const flow = flowTimes(finished.slice(0, 3), at(11));
  assert.strictEqual(flow.leadHours, null);
  assert.strictEqual(flow.cycleHours, null);
});

test("a reopened task is measured to its final DONE and counts every visit", () => {
  const reopened = [...finished, change("DONE", "IN_PROGRESS", 14), change("IN_PROGRESS", "DONE", 15)];
  const flow = flowTimes(reopened, at(20));
  assert.strictEqual(flow.leadHours, 15);
  assert.strictEqual(flow.hoursInStatus.IN_PROGRESS, 9);
});

test("without the creation row nothing is guessed", () => {
  assert.strictEqual(flowTimes(finished.slice(1)), null);
  assert.strictEqual(minutesInProgress(finished.slice(1)), null);
});

test("minutes In Progress feed the speed rule", () => {
  assert.strictEqual(minutesInProgress(finished, at(20)), 480);
  const skipped = [change(null, "TODO", 0), change("TODO", "DONE", 30)];
  assert.strictEqual(minutesInProgress(skipped, at(31)), 0);
});

test("speed rule: unchanged without history, catches skipped work with it", () => {
  const old = { status: "DONE", ageMinutes: 600, hoursLogged: 0 };
  assert.strictEqual(ruleSpeed(old), null);
  assert.strictEqual(ruleSpeed({ ...old, ageMinutes: 2 }).score, 70);

  const skipped = ruleSpeed({ ...old, inProgressMinutes: 0 });
  assert.strictEqual(skipped.severity, "MEDIUM");
  assert.match(skipped.message, /without ever being In Progress/);
  assert.match(ruleSpeed({ ...old, inProgressMinutes: 3 }).message, /only 3m In Progress/);

  assert.strictEqual(ruleSpeed({ ...old, inProgressMinutes: 30 }), null);
  assert.strictEqual(ruleSpeed({ ...old, inProgressMinutes: 0, hoursLogged: 1 }), null);
});

test("project summary averages finished tasks and lists the stuck ones", () => {
  const stuck = [change(null, "TODO", 0), change("TODO", "IN_PROGRESS", 1)];
  const summary = summarizeFlow(
    [
      { id: 1, title: "A", statusChanges: finished },
      { id: 2, title: "B", statusChanges: stuck },
      { id: 3, title: "Old task", statusChanges: [] },
    ],
    at(50)
  );
  assert.strictEqual(summary.tasksTotal, 3);
  assert.strictEqual(summary.tasksMeasured, 2);
  assert.strictEqual(summary.tasksFinished, 1);
  assert.strictEqual(summary.avgLeadHours, 12);
  assert.strictEqual(summary.avgCycleHours, 10);
  assert.strictEqual(summary.avgHoursInStatus.IN_PROGRESS, 28.5); // (8 + 49) / 2
  assert.deepStrictEqual(summary.stuck, [{ taskId: 2, title: "B", status: "IN_PROGRESS", hours: 49 }]);
});

test("status at a moment, and counts per column for the flow diagram", () => {
  assert.strictEqual(statusAt(finished, at(-1)), null);
  assert.strictEqual(statusAt(finished, at(5)), "IN_PROGRESS");
  assert.strictEqual(statusAt(finished, at(12)), "DONE");
  assert.deepStrictEqual(countByStatus(["TODO", "DONE", "DONE"]), { todo: 1, inProgress: 0, inReview: 0, done: 2 });
  const series = cumulativeFlowSeries([
    { id: 2, projectId: 1, date: "2026-03-11", todo: 1, inProgress: 0, inReview: 0, done: 2 },
    { id: 1, projectId: 1, date: "2026-03-10", todo: 3, inProgress: 0, inReview: 0, done: 0 },
  ]);
  assert.deepStrictEqual(series.map((d) => d.date), ["2026-03-10", "2026-03-11"]);
  assert.strictEqual(series[0].id, undefined);
});
