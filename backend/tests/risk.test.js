const test = require("node:test");
const assert = require("node:assert");
const { gini, zScore, upperFence, scoreTask, scoreMembers } = require("../services/riskScoring");
const { ruleNoEvidence, ruleSpeed, ruleBulkClosure, ruleExactDuplicate } = require("../services/rules");

test("gini: even workload is 0, one-person workload is high", () => {
  assert.strictEqual(gini([5, 5, 5, 5]), 0);
  assert.ok(gini([0, 0, 0, 20]) > 0.7);
  assert.strictEqual(gini([]), 0);
});

test("z-score and IQR fence find the odd one out", () => {
  const hours = [10, 11, 9, 10, 12, 40];
  assert.ok(zScore(40, hours) > 2);
  assert.ok(40 > upperFence(hours));
  assert.ok(!(12 > upperFence(hours)));
});

test("task risk: no flags = 0, one flag keeps its score, two flags combine below 100", () => {
  assert.strictEqual(scoreTask([]).score, 0);
  assert.strictEqual(scoreTask([{ type: "A", score: 40, message: "a" }]).score, 40);
  const both = scoreTask([{ type: "A", score: 40, message: "a" }, { type: "B", score: 50, message: "b" }]);
  assert.strictEqual(both.score, 70); // 1 - 0.6*0.5
  assert.strictEqual(both.reasons.length, 2);
});

test("resolved flags and flags without a score are ignored", () => {
  const r = scoreTask([
    { type: "A", score: 90, message: "a", resolved: true },
    { type: "B", score: null, message: "b" },
  ]);
  assert.strictEqual(r.score, 0);
});

function honest(id) {
  const logs = [1.5, 2.25, 3.5, 2.75].map((h, i) => ({ hours: h, loggedAt: new Date(Date.UTC(2026, 2, 1 + i * 2, 10)) }));
  return { id, name: `m${id}`, timeLogs: logs, tasks: [{ status: "DONE", evidenceCount: 2, openFlags: 0 }] };
}

test("a member with round bursts and no evidence scores far higher than honest teammates", () => {
  const cheat = {
    id: 99,
    name: "cheat",
    timeLogs: Array.from({ length: 6 }, (_, i) => ({ hours: 8, loggedAt: new Date(Date.UTC(2026, 2, 20, 23, i * 5)) })),
    tasks: [
      { status: "DONE", evidenceCount: 0, openFlags: 1 },
      { status: "DONE", evidenceCount: 0, openFlags: 1 },
    ],
  };
  const scores = scoreMembers([honest(1), honest(2), honest(3), cheat]);
  const byName = Object.fromEntries(scores.map((s) => [s.name, s]));
  assert.ok(byName.cheat.score > 60, `cheat scored ${byName.cheat.score}`);
  assert.ok(byName.m1.score < 15, `honest scored ${byName.m1.score}`);
  assert.ok(byName.cheat.reasons.length >= 3);
  assert.ok(byName.cheat.reasons.every((r) => r.message.length > 0));
});

test("simple rules", () => {
  assert.strictEqual(ruleNoEvidence({ status: "DONE", evidenceCount: 0 }).type, "NO_EVIDENCE");
  assert.strictEqual(ruleNoEvidence({ status: "DONE", evidenceCount: 1 }), null);
  assert.strictEqual(ruleNoEvidence({ status: "TODO", evidenceCount: 0 }), null);
  assert.strictEqual(ruleSpeed({ status: "DONE", ageMinutes: 2, hoursLogged: 0 }).type, "SPEED_ANOMALY");
  assert.strictEqual(ruleSpeed({ status: "DONE", ageMinutes: 60, hoursLogged: 0 }), null);
  assert.strictEqual(ruleBulkClosure({ actorName: "A", closedInWindow: 3 }).type, "BULK_CLOSURE");
  assert.strictEqual(ruleBulkClosure({ actorName: "A", closedInWindow: 2 }), null);
  assert.strictEqual(ruleExactDuplicate({ fileHash: "x", otherTaskHashes: ["x"] }).type, "DUPLICATE_UPLOAD");
  assert.strictEqual(ruleExactDuplicate({ fileHash: "x", otherTaskHashes: ["y"] }), null);
});
