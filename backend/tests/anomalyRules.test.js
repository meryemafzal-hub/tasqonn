const test = require("node:test");
const assert = require("node:assert");
const { countDistinctTasks, ruleBulkClosure, ruleIdleMember, IDLE_DAYS } = require("../services/rules");

const DAY_MS = 24 * 60 * 60 * 1000;
const now = new Date("2026-03-20T12:00:00Z");
const daysAgo = (n) => new Date(now.getTime() - n * DAY_MS);

test("bulk closure counts different tasks, not repeated moves of one task", () => {
  // One task moved to DONE three times: one closure, no flag.
  const sameTask = [{ taskId: 5 }, { taskId: 5 }, { taskId: 5 }];
  assert.strictEqual(countDistinctTasks(sameTask), 1);
  assert.strictEqual(ruleBulkClosure({ actorName: "A", closedInWindow: countDistinctTasks(sameTask) }), null);

  // Three different tasks: flagged.
  const threeTasks = [{ taskId: 1 }, { taskId: 2 }, { taskId: 2 }, { taskId: 3 }];
  assert.strictEqual(countDistinctTasks(threeTasks), 3);
  assert.strictEqual(ruleBulkClosure({ actorName: "A", closedInWindow: countDistinctTasks(threeTasks) }).type, "BULK_CLOSURE");
});

test("idle: a task assigned yesterday is not flagged, however quiet the week was", () => {
  const finding = ruleIdleMember({ openTasks: [{ id: 1, assignedAt: daysAgo(1), createdAt: daysAgo(30) }], activityCount: 0, now });
  assert.strictEqual(finding, null);
});

test("idle: a task held for 7+ days with no activity is flagged", () => {
  const finding = ruleIdleMember({ openTasks: [{ id: 1, assignedAt: daysAgo(10), createdAt: daysAgo(10) }], activityCount: 0, now });
  assert.strictEqual(finding.type, "IDLE_MEMBER");
  assert.strictEqual(finding.taskId, 1);
  assert.strictEqual(finding.details.heldDays, 10);
  assert.ok(finding.message.includes(`${IDLE_DAYS} days`));
});

test("idle: any activity in the window means not idle", () => {
  const finding = ruleIdleMember({ openTasks: [{ id: 1, assignedAt: daysAgo(10), createdAt: daysAgo(10) }], activityCount: 1, now });
  assert.strictEqual(finding, null);
});

test("idle: flags the task held longest, and ignores recent ones", () => {
  const openTasks = [
    { id: 1, assignedAt: daysAgo(2), createdAt: daysAgo(2) },
    { id: 2, assignedAt: daysAgo(9), createdAt: daysAgo(9) },
    { id: 3, assignedAt: daysAgo(15), createdAt: daysAgo(15) },
  ];
  const finding = ruleIdleMember({ openTasks, activityCount: 0, now });
  assert.strictEqual(finding.taskId, 3);
  assert.strictEqual(finding.details.openTasksHeldLong, 2);
});

test("idle: old tasks without assignedAt fall back to the creation date", () => {
  assert.strictEqual(ruleIdleMember({ openTasks: [{ id: 1, assignedAt: null, createdAt: daysAgo(8) }], activityCount: 0, now }).taskId, 1);
  assert.strictEqual(ruleIdleMember({ openTasks: [{ id: 1, assignedAt: null, createdAt: daysAgo(3) }], activityCount: 0, now }), null);
});

test("idle: exactly 7 days counts as a full week", () => {
  assert.strictEqual(ruleIdleMember({ openTasks: [{ id: 1, assignedAt: daysAgo(7), createdAt: daysAgo(7) }], activityCount: 0, now }).taskId, 1);
});
