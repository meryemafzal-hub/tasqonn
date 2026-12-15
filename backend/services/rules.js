// The simple threshold rules as pure functions (no database).
// anomalyService.js calls these, and the evaluation harness (eval/) calls the same
// functions, so what we measure is exactly what runs in production.

const SPEED_MAX_MINUTES = 5;
const SPEED_MAX_HOURS = 0.25;
const BULK_WINDOW_MINUTES = 10;
const BULK_MIN_TASKS = 3;

// DONE with no evidence that counts. evidenceCount excludes rejected files;
// rejectedCount only makes the message clearer.
function ruleNoEvidence({ status, evidenceCount, rejectedCount = 0 }) {
  if (status !== "DONE" || evidenceCount > 0) return null;
  return {
    type: "NO_EVIDENCE",
    severity: "MEDIUM",
    score: 40,
    message:
      rejectedCount > 0
        ? `Task is DONE but all of its evidence was rejected (${rejectedCount} file(s))`
        : "Task marked DONE without any evidence uploaded",
    details: { evidenceCount, rejectedCount },
  };
}

// DONE within minutes of creation with almost no hours logged.
function ruleSpeed({ status, ageMinutes, hoursLogged }) {
  if (status !== "DONE") return null;
  if (ageMinutes >= SPEED_MAX_MINUTES || hoursLogged >= SPEED_MAX_HOURS) return null;
  return {
    type: "SPEED_ANOMALY",
    severity: "HIGH",
    score: 70,
    message: `Task completed in ${Math.max(1, Math.round(ageMinutes))}m with ${hoursLogged}h logged`,
    details: { ageMinutes, hoursLogged },
  };
}

// The same person closed several tasks inside a short window.
function ruleBulkClosure({ actorName, closedInWindow }) {
  if (closedInWindow < BULK_MIN_TASKS) return null;
  return {
    type: "BULK_CLOSURE",
    severity: "MEDIUM",
    score: 60,
    message: `${actorName} closed ${closedInWindow} tasks within ${BULK_WINDOW_MINUTES} minutes`,
    details: { actorName, closedTasks: closedInWindow, windowMinutes: BULK_WINDOW_MINUTES },
  };
}

// Exact copy: another task already has a file (or commit link) with the same SHA-256.
function ruleExactDuplicate({ fileHash, otherTaskHashes, matchedTaskId = null }) {
  if (!fileHash || !otherTaskHashes.includes(fileHash)) return null;
  return {
    type: "DUPLICATE_UPLOAD",
    severity: "HIGH",
    score: 85,
    message: `Identical evidence (same SHA-256) already used on ${matchedTaskId ? `task #${matchedTaskId}` : "another task"}`,
    details: { fileHash, matchedTaskId },
  };
}

module.exports = {
  ruleNoEvidence,
  ruleSpeed,
  ruleBulkClosure,
  ruleExactDuplicate,
  BULK_WINDOW_MINUTES,
  BULK_MIN_TASKS,
};
