const test = require("node:test");
const assert = require("node:assert");
const { ruleNoEvidence, ruleExactDuplicate } = require("../services/rules");
const { scoreTask } = require("../services/riskScoring");
const { isCountedEvidence, cleanCommitLink } = require("../services/evidenceRules");
const { buildBurndown } = require("../services/burndown");

test("an exact duplicate raises the task risk and names the other task", () => {
  const flag = ruleExactDuplicate({ fileHash: "x", otherTaskHashes: ["x"], matchedTaskId: 7 });
  assert.match(flag.message, /task #7/);
  assert.strictEqual(scoreTask([flag]).score, 85);
});

test("rejected evidence does not count, pending and approved do", () => {
  assert.strictEqual(isCountedEvidence({ status: "REJECTED" }), false);
  assert.strictEqual(isCountedEvidence({ status: "PENDING" }), true);
  assert.strictEqual(isCountedEvidence({ status: "APPROVED" }), true);
  assert.match(ruleNoEvidence({ status: "DONE", evidenceCount: 0, rejectedCount: 2 }).message, /rejected \(2/);
});

test("commit links: one commit or pull request is accepted and cleaned", () => {
  const sha = "40ad0a5696811ef94a5ba70c6bb0ccfc91d61e88";
  assert.strictEqual(cleanCommitLink(`https://github.com/a/b/commit/${sha}?diff=split#r1`), `https://github.com/a/b/commit/${sha}`);
  assert.strictEqual(cleanCommitLink(" https://github.com/a/b/pull/12/files "), "https://github.com/a/b/pull/12");
  assert.ok(cleanCommitLink("https://gitlab.com/g/p/-/merge_requests/3"));
  assert.ok(cleanCommitLink("https://bitbucket.org/a/b/pull-requests/4"));
});

test("commit links: anything else is refused", () => {
  for (const bad of ["", null, "hello", "javascript:alert(1)", "http://github.com/a/b/pull/1",
    "https://github.com/a/b", "https://github.com/a/b/commit/xyz", "https://github.com/a/b/pull/12abc"]) {
    assert.strictEqual(cleanCommitLink(bad), null, String(bad));
  }
});

test("burndown uses story points and the real completion date", () => {
  const sprint = {
    startDate: "2026-03-01T00:00:00Z",
    endDate: "2026-03-05T00:00:00Z",
    tasks: [
      // finished on 2 March, edited again on 4 March
      { status: "DONE", storyPoints: 5, completedAt: "2026-03-02T00:00:00Z", updatedAt: "2026-03-04T00:00:00Z" },
      // closed before completedAt existed: falls back to updatedAt
      { status: "DONE", storyPoints: 2, completedAt: null, updatedAt: "2026-03-03T00:00:00Z" },
      { status: "TODO", storyPoints: 3, completedAt: null, updatedAt: "2026-03-01T00:00:00Z" },
    ],
  };
  const { totalPoints, series } = buildBurndown(sprint, new Date("2026-03-04T00:00:00Z"));
  assert.strictEqual(totalPoints, 10);
  assert.deepStrictEqual(series.map((d) => d.actual), [10, 5, 3, 3, null]);
  assert.deepStrictEqual(series.map((d) => d.ideal), [10, 7.5, 5, 2.5, 0]);
});
