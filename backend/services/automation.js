// A few fixed "when X happens, do Y" rules. Not a rule builder on purpose: every rule is written
// out here, so it can be explained in one sentence and switched off per project
// (Project.automationEnabled, in the Risk & Integrity tab).
//
// None of these rules can make a task DONE without a supervisor's decision: the only move to DONE
// happens when a supervisor approves evidence on a task the assignee already put In Review.

const AUTOMATION_RULES = [
  {
    id: "EVIDENCE_APPROVED_TO_DONE",
    text: "When a supervisor approves evidence on a task that is In Review, move it to Done.",
  },
  {
    id: "EVIDENCE_REJECTED_TO_IN_PROGRESS",
    text: "When evidence on a task In Review is rejected and no other evidence counts, move it back to In Progress.",
  },
  {
    id: "TIMER_STARTED_TO_IN_PROGRESS",
    text: "When someone starts a timer on a To Do task, move it to In Progress.",
  },
  {
    id: "IN_REVIEW_NOTIFY_REVIEWERS",
    text: "When a task moves to In Review, notify the team's supervisors.",
  },
];

// ---------------------------------------------------------------- pure decision

// event: "EVIDENCE_APPROVED" | "EVIDENCE_REJECTED" | "TIMER_STARTED"
// task:  { status, countedEvidence } (countedEvidence = evidence that is not rejected)
// Returns { ruleId, moveTo, reason } or null when no rule applies.
function decideAutomation(event, task) {
  if (event === "EVIDENCE_APPROVED" && task.status === "IN_REVIEW") {
    return { ruleId: "EVIDENCE_APPROVED_TO_DONE", moveTo: "DONE", reason: "evidence approved" };
  }
  if (event === "EVIDENCE_REJECTED" && task.status === "IN_REVIEW" && task.countedEvidence === 0) {
    return { ruleId: "EVIDENCE_REJECTED_TO_IN_PROGRESS", moveTo: "IN_PROGRESS", reason: "evidence rejected" };
  }
  if (event === "TIMER_STARTED" && task.status === "TODO") {
    return { ruleId: "TIMER_STARTED_TO_IN_PROGRESS", moveTo: "IN_PROGRESS", reason: "timer started" };
  }
  return null;
}

// ------------------------------------------------------------ database wrapper

// Run the rules for one event. actorName is the person whose action triggered it.
// Returns the decision that was carried out, or null.
async function runAutomation({ event, taskId, actorName, io }) {
  // Required here, not at the top, to keep the pure part above free of database imports.
  const prisma = require("../prisma/client");
  const { COUNTED_EVIDENCE } = require("./evidenceRules");
  const { moveTaskBySystem } = require("./taskStatus");

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { project: { select: { automationEnabled: true } } },
  });
  if (!task || !task.project.automationEnabled) return null;

  const countedEvidence = await prisma.evidenceFile.count({ where: { taskId, ...COUNTED_EVIDENCE } });
  const decision = decideAutomation(event, { status: task.status, countedEvidence });
  if (!decision) return null;

  const moved = await moveTaskBySystem({
    taskId,
    toStatus: decision.moveTo,
    source: "AUTOMATION",
    actorName: `Automation (${decision.reason} by ${actorName})`,
    reason: decision.ruleId,
    io,
  });
  if (!moved) return null;

  if (decision.moveTo === "DONE") {
    // Same checks as a person moving it to DONE (bulk closure is left out: it is about one
    // person closing many tasks, and here a supervisor reviewed each one).
    const { runAllRulesForTask } = require("./anomalyService");
    const { verifyTaskGithub } = require("./githubVerification");
    const { enqueue } = require("./jobQueue");
    await runAllRulesForTask(taskId);
    enqueue("verify-github", () => verifyTaskGithub(taskId));
  }
  if (decision.moveTo === "IN_REVIEW") await notifyReviewersOnReview({ task: moved });
  return decision;
}

// Rule IN_REVIEW_NOTIFY_REVIEWERS. Call it after any move to In Review, by a person or by GitHub.
async function notifyReviewersOnReview({ task, actorId = null }) {
  const prisma = require("../prisma/client");
  const { notify, reviewerIds } = require("./notifications");

  const project = await prisma.project.findUnique({
    where: { id: task.projectId },
    select: { teamId: true, automationEnabled: true },
  });
  if (!project || !project.automationEnabled) return;

  await notify({
    userIds: await reviewerIds(project.teamId, actorId),
    actorId,
    type: "TASK_IN_REVIEW",
    message: `"${task.title}" is ready for review`,
    taskId: task.id,
    projectId: task.projectId,
  });
}

module.exports = { AUTOMATION_RULES, decideAutomation, runAutomation, notifyReviewersOnReview };
