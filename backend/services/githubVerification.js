// GitHub evidence verification.
//
// Flow: GitHub sends a webhook -> routes/github.js checks the signature and stores the
// pull request -> verifyTaskGithub() compares it with the task and raises explainable flags.
//
// The functions in the top half are pure (no database) so they are easy to unit-test.
const crypto = require("crypto");

// ---------------------------------------------------------------- pure helpers

// GitHub signs the raw request body with HMAC-SHA256 and sends "sha256=<hex>".
function verifySignature(rawBody, signatureHeader, secret) {
  if (!rawBody || !signatureHeader || !secret) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  // timingSafeEqual throws if lengths differ, so check that first.
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// A PR belongs to a task if its title or branch name contains "TASK-<id>".
function extractTaskId(...texts) {
  for (const text of texts) {
    const match = /TASK[-_ ]?(\d+)/i.exec(text || "");
    if (match) return Number(match[1]);
  }
  return null;
}

// Pick out the fields we need from a "pull_request" webhook payload.
function parsePullRequest(payload) {
  const pr = payload.pull_request;
  if (!pr) return null;
  return {
    prNumber: pr.number,
    title: pr.title || "",
    authorLogin: (pr.user && pr.user.login) || "",
    merged: Boolean(pr.merged),
    additions: pr.additions || 0,
    deletions: pr.deletions || 0,
    headSha: (pr.head && pr.head.sha) || null,
    taskId: extractTaskId(pr.title, pr.head && pr.head.ref),
  };
}

// Should this pull_request event move its task to In Review? Returns "IN_REVIEW" or null.
// - only an open, non-draft, unmerged PR moves a task, and only out of To Do / In Progress;
// - only when the PR is opened, reopened, marked ready, or newly linked to the task, so a
//   supervisor who moves the card back is not overruled by the next push;
// - a merge NEVER moves a task to DONE: that still needs evidence and a person's decision.
const REVIEW_ACTIONS = ["opened", "reopened", "ready_for_review"];

function reviewMoveFor(payload, taskStatus, newlyLinked = false) {
  const pr = payload.pull_request;
  if (!pr || !["TODO", "IN_PROGRESS"].includes(taskStatus)) return null;
  if (pr.state !== "open" || pr.draft || pr.merged) return null;
  if (!REVIEW_ACTIONS.includes(payload.action) && !newlyLinked) return null;
  return "IN_REVIEW";
}

// Pick out the CI result from a "check_suite" webhook payload.
function parseCheckSuite(payload) {
  const suite = payload.check_suite;
  if (!suite) return null;
  let ciState = "pending";
  if (suite.status === "completed") {
    ciState = suite.conclusion === "success" ? "success" : "failure";
  }
  return {
    headSha: suite.head_sha,
    prNumbers: (suite.pull_requests || []).map((p) => p.number),
    ciState,
  };
}

// Tunable thresholds (kept in one place so the thesis can report them).
const DEFAULTS = {
  trivialLines: 5, // a merged change smaller than this...
  trivialMinHours: 2, // ...while this many hours were logged looks suspicious
};

// Compare a finished task with its pull requests. Returns a list of findings:
// { type, severity, score, message, details }. Every message says *why* it was raised.
function evaluateGithub({ assignee, pullRequests, hoursLogged }, config = DEFAULTS) {
  const findings = [];
  if (pullRequests.length === 0) return findings; // task is not tracked through GitHub

  // 1. Was the work done by the assignee?
  if (assignee && assignee.githubLogin) {
    const mine = pullRequests.some(
      (pr) => pr.authorLogin.toLowerCase() === assignee.githubLogin.toLowerCase()
    );
    if (!mine) {
      const authors = [...new Set(pullRequests.map((pr) => pr.authorLogin))];
      findings.push({
        type: "GITHUB_AUTHOR_MISMATCH",
        severity: "HIGH",
        score: 80,
        message: `Linked PR(s) were authored by ${authors.join(", ")}, not the assignee (${assignee.githubLogin})`,
        details: { authors, assignee: assignee.githubLogin },
      });
    }
  }

  // 2. Was anything actually merged?
  const merged = pullRequests.filter((pr) => pr.merged);
  if (merged.length === 0) {
    findings.push({
      type: "GITHUB_PR_NOT_MERGED",
      severity: "MEDIUM",
      score: 50,
      message: `Task is DONE but none of its ${pullRequests.length} linked PR(s) is merged`,
      details: { prNumbers: pullRequests.map((pr) => pr.prNumber) },
    });
  }

  // 3. Does the merged code pass CI?
  const failing = merged.filter((pr) => pr.ciState === "failure");
  if (failing.length > 0) {
    findings.push({
      type: "GITHUB_CI_FAILING",
      severity: "MEDIUM",
      score: 55,
      message: `CI failed on merged PR #${failing.map((pr) => pr.prNumber).join(", #")}`,
      details: { prNumbers: failing.map((pr) => pr.prNumber) },
    });
  }

  // 4. Is the change tiny compared with the hours claimed?
  if (merged.length > 0) {
    const lines = merged.reduce((sum, pr) => sum + pr.additions + pr.deletions, 0);
    if (lines < config.trivialLines && hoursLogged >= config.trivialMinHours) {
      findings.push({
        type: "GITHUB_TRIVIAL_DIFF",
        severity: "LOW",
        score: 30,
        message: `${hoursLogged}h logged but the merged change is only ${lines} line(s)`,
        details: { lines, hoursLogged },
      });
    }
  }
  return findings;
}

const GITHUB_TYPES = [
  "GITHUB_AUTHOR_MISMATCH",
  "GITHUB_PR_NOT_MERGED",
  "GITHUB_CI_FAILING",
  "GITHUB_TRIVIAL_DIFF",
];

// ------------------------------------------------------------ database wrapper

// Re-check one task. Raises new flags and closes GitHub flags that no longer apply
// (for example, the PR was merged after the task was marked DONE).
async function verifyTaskGithub(taskId) {
  const prisma = require("../prisma/client");
  const { createAnomalyIfNew } = require("./anomalyService");

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      assignedTo: { select: { githubLogin: true } },
      githubPullRequests: true,
      timeLogs: { select: { hours: true } },
    },
  });
  if (!task || task.status !== "DONE") return [];

  const hoursLogged = task.timeLogs.reduce((sum, l) => sum + l.hours, 0);
  const findings = evaluateGithub({
    assignee: task.assignedTo,
    pullRequests: task.githubPullRequests,
    hoursLogged,
  });

  for (const f of findings) {
    await createAnomalyIfNew({ taskId, ...f });
  }

  const stillTrue = new Set(findings.map((f) => f.type));
  await prisma.anomalyLog.updateMany({
    where: {
      taskId,
      resolved: false,
      type: { in: GITHUB_TYPES.filter((t) => !stillTrue.has(t)) },
    },
    data: { resolved: true },
  });
  return findings;
}

module.exports = {
  verifySignature,
  extractTaskId,
  parsePullRequest,
  parseCheckSuite,
  reviewMoveFor,
  evaluateGithub,
  verifyTaskGithub,
  DEFAULTS,
  GITHUB_TYPES,
};
