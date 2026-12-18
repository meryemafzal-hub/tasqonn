const test = require("node:test");
const assert = require("node:assert");
const { reviewMoveFor } = require("../services/githubVerification");

const event = (action, pr = {}) => ({
  action,
  pull_request: { state: "open", draft: false, merged: false, ...pr },
});

test("an opened, reopened or ready PR moves To Do / In Progress to In Review", () => {
  for (const action of ["opened", "reopened", "ready_for_review"]) {
    assert.strictEqual(reviewMoveFor(event(action), "IN_PROGRESS"), "IN_REVIEW", action);
  }
  assert.strictEqual(reviewMoveFor(event("opened"), "TODO"), "IN_REVIEW");
});

test("a merge never moves a task, and never to DONE", () => {
  const merged = event("closed", { state: "closed", merged: true });
  for (const status of ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"]) {
    assert.strictEqual(reviewMoveFor(merged, status), null, status);
  }
});

test("drafts, closed PRs and tasks already in review or done are left alone", () => {
  assert.strictEqual(reviewMoveFor(event("opened", { draft: true }), "IN_PROGRESS"), null);
  assert.strictEqual(reviewMoveFor(event("closed", { state: "closed" }), "IN_PROGRESS"), null);
  assert.strictEqual(reviewMoveFor(event("opened"), "IN_REVIEW"), null);
  assert.strictEqual(reviewMoveFor(event("opened"), "DONE"), null);
});

test("new pushes do not overrule a supervisor, but a newly linked PR does count", () => {
  assert.strictEqual(reviewMoveFor(event("synchronize"), "IN_PROGRESS"), null);
  assert.strictEqual(reviewMoveFor(event("edited"), "IN_PROGRESS"), null);
  assert.strictEqual(reviewMoveFor(event("edited"), "IN_PROGRESS", true), "IN_REVIEW");
  assert.strictEqual(reviewMoveFor({ action: "opened" }, "TODO"), null);
});
