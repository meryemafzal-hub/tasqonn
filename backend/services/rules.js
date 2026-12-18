// The simple threshold rules as pure functions (no database).
// anomalyService.js calls these, and the evaluation harness (eval/) calls the same
// functions, so what we measure is exactly what runs in production.

const SPEED_MAX_MINUTES = 5;
const SPEED_MAX_HOURS = 0.25;
const BULK_WINDOW_MINUTES = 10;
const BULK_MIN_TASKS = 3;
const DAILY_LONG_HOURS = 12; // more than this in one day is unusual
const DAILY_EXTREME_HOURS = 16; // more than this leaves under 8 hours for everything else
const UNSUPPORTED_MIN_HOURS = 4;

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
// inProgressMinutes (optional) is the time the task really spent In Progress, from its status
// history. With it, an old task that jumped to DONE without real work time is caught too.
// It is left out when the task has no full history, and then the rule works as before.
function ruleSpeed({ status, ageMinutes, hoursLogged, inProgressMinutes = null }) {
  if (status !== "DONE" || hoursLogged >= SPEED_MAX_HOURS) return null;
  if (ageMinutes < SPEED_MAX_MINUTES) {
    return {
      type: "SPEED_ANOMALY",
      severity: "HIGH",
      score: 70,
      message: `Task completed in ${Math.max(1, Math.round(ageMinutes))}m with ${hoursLogged}h logged`,
      details: { ageMinutes, hoursLogged },
    };
  }
  if (inProgressMinutes !== null && inProgressMinutes < SPEED_MAX_MINUTES) {
    return {
      type: "SPEED_ANOMALY",
      severity: "MEDIUM",
      score: 55,
      message:
        inProgressMinutes === 0
          ? `Task went to DONE without ever being In Progress, with ${hoursLogged}h logged`
          : `Task spent only ${Math.max(1, Math.round(inProgressMinutes))}m In Progress with ${hoursLogged}h logged`,
      details: { ageMinutes, inProgressMinutes, hoursLogged },
    };
  }
  return null;
}

// One person claims too many hours for a single day, added up over all their tasks.
// timerHours (optional) is the part measured by the start/stop timer; the message says how much
// was timed and how much typed in, so the supervisor can see which hours are only a claim.
function ruleDailyHours({ memberName, workDate, hoursThatDay, timerHours = 0 }) {
  if (hoursThatDay <= DAILY_LONG_HOURS) return null;
  const extreme = hoursThatDay > DAILY_EXTREME_HOURS;
  const manualHours = Math.round((hoursThatDay - timerHours) * 100) / 100;
  return {
    type: "DAILY_HOURS_LIMIT",
    severity: extreme ? "HIGH" : "MEDIUM",
    score: extreme ? 80 : 55,
    message:
      `${memberName} logged ${hoursThatDay}h for ${workDate}, more than ${extreme ? DAILY_EXTREME_HOURS : DAILY_LONG_HOURS}h in one day` +
      timedNote(timerHours, manualHours),
    details: { workDate, hoursThatDay, timerHours, manualHours, limit: extreme ? DAILY_EXTREME_HOURS : DAILY_LONG_HOURS },
  };
}

// " (2h timed, 4h typed in)" when some hours came from the timer, otherwise nothing.
function timedNote(timerHours, manualHours) {
  return timerHours > 0 ? ` (${timerHours}h timed, ${manualHours}h typed in)` : "";
}

// Many hours were claimed on a finished task, but nothing shows the work: no evidence that
// counts and no GitHub pull request. Having either one is enough, so non-code work is not
// punished for having no pull request.
// timerHours (optional): the part measured by the timer, shown in the message as above.
function ruleUnsupportedHours({ status, hoursLogged, evidenceCount, pullRequestCount, timerHours = 0 }) {
  if (status !== "DONE" || hoursLogged < UNSUPPORTED_MIN_HOURS) return null;
  if (evidenceCount > 0 || pullRequestCount > 0) return null;
  const manualHours = Math.round((hoursLogged - timerHours) * 100) / 100;
  return {
    type: "UNSUPPORTED_HOURS",
    severity: "MEDIUM",
    score: 45,
    message:
      `${hoursLogged}h logged${timedNote(timerHours, manualHours)}, but there is no evidence and no linked pull request`,
    details: { hoursLogged, timerHours, manualHours, evidenceCount, pullRequestCount, minHours: UNSUPPORTED_MIN_HOURS },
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
  ruleDailyHours,
  ruleUnsupportedHours,
  ruleExactDuplicate,
  BULK_WINDOW_MINUTES,
  BULK_MIN_TASKS,
};
