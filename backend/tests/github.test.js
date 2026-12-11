const test = require("node:test");
const assert = require("node:assert");
const crypto = require("crypto");
const {
  verifySignature,
  extractTaskId,
  parsePullRequest,
  parseCheckSuite,
  evaluateGithub,
} = require("../services/githubVerification");

const sign = (body, secret) => "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");

test("a correct signature is accepted", () => {
  const body = Buffer.from('{"a":1}');
  assert.strictEqual(verifySignature(body, sign(body, "s3cret"), "s3cret"), true);
});

test("wrong secret, tampered body, missing header are all rejected", () => {
  const body = Buffer.from('{"a":1}');
  assert.strictEqual(verifySignature(body, sign(body, "other"), "s3cret"), false);
  assert.strictEqual(verifySignature(Buffer.from('{"a":2}'), sign(body, "s3cret"), "s3cret"), false);
  assert.strictEqual(verifySignature(body, undefined, "s3cret"), false);
  assert.strictEqual(verifySignature(body, "sha256=short", "s3cret"), false);
});

test("task id is read from PR title or branch", () => {
  assert.strictEqual(extractTaskId("Fix login (TASK-12)", "main"), 12);
  assert.strictEqual(extractTaskId("Fix login", "feature/task_7-login"), 7);
  assert.strictEqual(extractTaskId("Fix login", "main"), null);
});

test("pull_request payload is parsed", () => {
  const pr = parsePullRequest({
    pull_request: {
      number: 4, title: "TASK-3 add form", user: { login: "Ali" }, merged: true,
      additions: 40, deletions: 2, head: { sha: "abc", ref: "feat" },
    },
  });
  assert.deepStrictEqual(pr, {
    prNumber: 4, title: "TASK-3 add form", authorLogin: "Ali", merged: true,
    additions: 40, deletions: 2, headSha: "abc", taskId: 3,
  });
});

test("check_suite maps conclusion to ciState", () => {
  const base = { check_suite: { head_sha: "abc", pull_requests: [{ number: 4 }] } };
  assert.strictEqual(parseCheckSuite({ check_suite: { ...base.check_suite, status: "completed", conclusion: "success" } }).ciState, "success");
  assert.strictEqual(parseCheckSuite({ check_suite: { ...base.check_suite, status: "completed", conclusion: "failure" } }).ciState, "failure");
  assert.strictEqual(parseCheckSuite({ check_suite: { ...base.check_suite, status: "in_progress" } }).ciState, "pending");
});

const goodPr = { prNumber: 1, authorLogin: "ali", merged: true, additions: 50, deletions: 5, ciState: "success" };

test("a clean, merged PR by the assignee raises nothing", () => {
  const f = evaluateGithub({ assignee: { githubLogin: "Ali" }, pullRequests: [goodPr], hoursLogged: 3 });
  assert.deepStrictEqual(f, []);
});

test("a task with no linked PR is not judged", () => {
  assert.deepStrictEqual(evaluateGithub({ assignee: { githubLogin: "ali" }, pullRequests: [], hoursLogged: 9 }), []);
});

test("PR by somebody else is flagged HIGH", () => {
  const f = evaluateGithub({ assignee: { githubLogin: "ali" }, pullRequests: [{ ...goodPr, authorLogin: "bob" }], hoursLogged: 3 });
  assert.strictEqual(f[0].type, "GITHUB_AUTHOR_MISMATCH");
  assert.strictEqual(f[0].severity, "HIGH");
  assert.match(f[0].message, /bob/);
});

test("assignee without a linked GitHub login is not judged on authorship", () => {
  const f = evaluateGithub({ assignee: { githubLogin: null }, pullRequests: [{ ...goodPr, authorLogin: "bob" }], hoursLogged: 3 });
  assert.deepStrictEqual(f, []);
});

test("unmerged, failing CI and trivial diff are each flagged", () => {
  const unmerged = evaluateGithub({ assignee: null, pullRequests: [{ ...goodPr, merged: false }], hoursLogged: 1 });
  assert.deepStrictEqual(unmerged.map((x) => x.type), ["GITHUB_PR_NOT_MERGED"]);

  const failing = evaluateGithub({ assignee: null, pullRequests: [{ ...goodPr, ciState: "failure" }], hoursLogged: 1 });
  assert.deepStrictEqual(failing.map((x) => x.type), ["GITHUB_CI_FAILING"]);

  const trivial = evaluateGithub({ assignee: null, pullRequests: [{ ...goodPr, additions: 1, deletions: 1 }], hoursLogged: 6 });
  assert.deepStrictEqual(trivial.map((x) => x.type), ["GITHUB_TRIVIAL_DIFF"]);
});

test("a small change with few hours is fine", () => {
  const f = evaluateGithub({ assignee: null, pullRequests: [{ ...goodPr, additions: 1, deletions: 1 }], hoursLogged: 0.5 });
  assert.deepStrictEqual(f, []);
});
