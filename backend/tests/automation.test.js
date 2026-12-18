const test = require("node:test");
const assert = require("node:assert");
const { decideAutomation, AUTOMATION_RULES } = require("../services/automation");

const task = (status, countedEvidence = 1) => ({ status, countedEvidence });

test("approved evidence closes a task only when it is In Review", () => {
  assert.strictEqual(decideAutomation("EVIDENCE_APPROVED", task("IN_REVIEW")).moveTo, "DONE");
  for (const status of ["TODO", "IN_PROGRESS", "DONE"]) {
    assert.strictEqual(decideAutomation("EVIDENCE_APPROVED", task(status)), null, status);
  }
});

test("rejected evidence sends an In Review task back only if nothing else counts", () => {
  assert.strictEqual(decideAutomation("EVIDENCE_REJECTED", task("IN_REVIEW", 0)).moveTo, "IN_PROGRESS");
  assert.strictEqual(decideAutomation("EVIDENCE_REJECTED", task("IN_REVIEW", 1)), null);
  // A DONE task is never reopened by a rule; the NO_EVIDENCE flag covers it instead.
  assert.strictEqual(decideAutomation("EVIDENCE_REJECTED", task("DONE", 0)), null);
});

test("starting a timer moves To Do to In Progress, nothing else", () => {
  assert.strictEqual(decideAutomation("TIMER_STARTED", task("TODO")).moveTo, "IN_PROGRESS");
  assert.strictEqual(decideAutomation("TIMER_STARTED", task("IN_REVIEW")), null);
});

test("no rule moves a task to DONE except a supervisor's approval", () => {
  const events = ["EVIDENCE_APPROVED", "EVIDENCE_REJECTED", "TIMER_STARTED", "SOMETHING_ELSE"];
  const statuses = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];
  for (const event of events) {
    for (const status of statuses) {
      for (const counted of [0, 1]) {
        const d = decideAutomation(event, task(status, counted));
        if (d && d.moveTo === "DONE") assert.strictEqual(event, "EVIDENCE_APPROVED");
        if (d) assert.ok(AUTOMATION_RULES.some((r) => r.id === d.ruleId), d.ruleId);
      }
    }
  }
});
