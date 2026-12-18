// Anomaly detection service — pluggable rule registry.
// Rules: NO_EVIDENCE, SPEED_ANOMALY, DUPLICATE_UPLOAD (exact + near-duplicate image),
// IDLE_MEMBER, BULK_CLOSURE, EVIDENCE_PREDATES_TASK, DAILY_HOURS_LIMIT, UNSUPPORTED_HOURS. GitHub rules live in githubVerification.js.
const prisma = require("../prisma/client");
const { appendAudit } = require("./audit");
const { notify } = require("./notifications");
const {
  perceptualHash,
  readExifDate,
  isNearDuplicate,
  hammingDistance,
  evaluateEvidenceTime,
} = require("./evidenceAnalysis");
const {
  ruleNoEvidence,
  ruleSpeed,
  ruleBulkClosure,
  ruleExactDuplicate,
  ruleDailyHours,
  ruleUnsupportedHours,
  ruleIdleMember,
  countDistinctTasks,
  BULK_WINDOW_MINUTES,
  IDLE_DAYS,
} = require("./rules");
const { COUNTED_EVIDENCE } = require("./evidenceRules");
const { minutesInProgress } = require("./flow");
const { splitHours } = require("./timer");

// `score` (0-100) and `details` (the numbers behind the message) are optional;
// they feed the risk model and make every flag explainable.
async function createAnomalyIfNew({ taskId, type, severity, message, score, details }) {
  const existing = await prisma.anomalyLog.findFirst({
    where: { taskId, type, resolved: false },
  });
  if (existing) return existing;

  const anomaly = await prisma.anomalyLog.create({
    data: {
      taskId,
      type,
      severity,
      message,
      score: score ?? null,
      details: details ? JSON.stringify(details) : null,
    },
  });
  await appendAudit({ action: "anomaly.flagged", entity: "AnomalyLog", entityId: anomaly.id, payload: { taskId, type, message } });

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { title: true, projectId: true, assignedToId: true },
  });
  await notify({
    userIds: [task?.assignedToId],
    type: "FLAG_RAISED",
    message: `Your task "${task?.title}" was flagged: ${message}`,
    taskId,
    projectId: task?.projectId,
  });
  return anomaly;
}

// 1. NO_EVIDENCE: Task marked DONE with no evidence, or only rejected evidence.
async function checkNoEvidence(taskId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task || task.status !== "DONE") return null;

  const [evidenceCount, rejectedCount] = await Promise.all([
    prisma.evidenceFile.count({ where: { taskId, ...COUNTED_EVIDENCE } }),
    prisma.evidenceFile.count({ where: { taskId, status: "REJECTED" } }),
  ]);

  const finding = ruleNoEvidence({ status: task.status, evidenceCount, rejectedCount });
  return finding ? createAnomalyIfNew({ taskId, ...finding }) : null;
}

// 2. SPEED_ANOMALY: Task marked DONE suspiciously fast (< 5 mins from creation, or < 5 mins
// In Progress when the status history is complete) with < 0.25h logged.
async function checkSpeedAnomaly(taskId) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { statusChanges: true },
  });
  if (!task || task.status !== "DONE") return null;

  const ageMinutes = (Date.now() - new Date(task.createdAt).getTime()) / 60000;
  const logs = await prisma.timeLog.aggregate({
    where: { taskId },
    _sum: { hours: true },
  });
  const totalHours = logs._sum.hours || 0;

  const finding = ruleSpeed({
    status: task.status,
    ageMinutes,
    hoursLogged: totalHours,
    inProgressMinutes: minutesInProgress(task.statusChanges),
  });
  return finding ? createAnomalyIfNew({ taskId, ...finding }) : null;
}

// 3. DUPLICATE_UPLOAD: Same fileHash uploaded on a different task of the SAME team.
// Limited to the team like the near-duplicate check, so another team's files are never
// compared and its task numbers never appear in a message.
async function checkDuplicateUpload(taskId, fileHash) {
  if (!fileHash) return null;

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { project: { select: { teamId: true } } },
  });
  if (!task) return null;

  const duplicate = await prisma.evidenceFile.findFirst({
    where: { fileHash, taskId: { not: taskId }, task: { project: { teamId: task.project.teamId } } },
  });
  if (!duplicate) return null;

  const finding = ruleExactDuplicate({
    fileHash,
    otherTaskHashes: [duplicate.fileHash],
    matchedTaskId: duplicate.taskId,
  });
  return finding ? createAnomalyIfNew({ taskId, ...finding }) : null;
}

// 5. BULK_CLOSURE: the same person moved 3+ DIFFERENT tasks to DONE within 10 minutes.
// Uses the status history, matched by user id (names are not unique). Only moves made by
// the person count, not GitHub or automation moves.
async function checkBulkClosure(taskId, actor) {
  const since = new Date(Date.now() - BULK_WINDOW_MINUTES * 60 * 1000);
  const recent = await prisma.taskStatusChange.findMany({
    where: { changedById: actor.id, source: "USER", toStatus: "DONE", changedAt: { gte: since } },
    select: { taskId: true },
  });
  const finding = ruleBulkClosure({ actorName: actor.name, closedInWindow: countDistinctTasks(recent) });
  return finding ? createAnomalyIfNew({ taskId, ...finding }) : null;
}

// 6. DAILY_HOURS_LIMIT: checked after every time log, over all tasks of that person.
async function checkDailyHours({ taskId, userId, memberName, workDate }) {
  const logs = await prisma.timeLog.findMany({ where: { userId, workDate }, select: { hours: true, source: true } });
  const { timerHours, manualHours } = splitHours(logs);
  const hoursThatDay = Math.round((timerHours + manualHours) * 100) / 100;
  const finding = ruleDailyHours({ memberName, workDate, hoursThatDay, timerHours });
  return finding ? createAnomalyIfNew({ taskId, ...finding }) : null;
}

// 7. UNSUPPORTED_HOURS: hours on a DONE task with nothing to show for them.
// Safe to call after any change: it also closes the flag once evidence or a PR appears.
async function checkUnsupportedHours(taskId) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      status: true,
      timeLogs: { select: { hours: true, source: true } },
      _count: { select: { evidence: { where: COUNTED_EVIDENCE }, githubPullRequests: true } },
    },
  });
  if (!task) return null;

  const { timerHours, manualHours } = splitHours(task.timeLogs);
  const finding = ruleUnsupportedHours({
    status: task.status,
    hoursLogged: Math.round((timerHours + manualHours) * 100) / 100,
    timerHours,
    evidenceCount: task._count.evidence,
    pullRequestCount: task._count.githubPullRequests,
  });
  if (finding) return createAnomalyIfNew({ taskId, ...finding });

  await prisma.anomalyLog.updateMany({
    where: { taskId, type: "UNSUPPORTED_HOURS", resolved: false },
    data: { resolved: true },
  });
  return null;
}

// Background job run after an upload: perceptual hash, near-duplicate check, EXIF check.
// Runs through services/jobQueue.js so the upload response is not delayed.
async function verifyEvidenceFile(evidenceId, buffer, mimetype) {
  const evidence = await prisma.evidenceFile.findUnique({
    where: { id: evidenceId },
    include: { task: { select: { id: true, createdAt: true, project: { select: { teamId: true } } } } },
  });
  if (!evidence) return;

  const isImage = (mimetype || "").startsWith("image/");
  const phash = isImage ? await perceptualHash(buffer) : null;
  const exifTakenAt = isImage ? readExifDate(buffer) : null;

  await prisma.evidenceFile.update({
    where: { id: evidenceId },
    data: { perceptualHash: phash, exifTakenAt, verifiedAt: new Date() },
  });

  // Near-duplicate: a similar-looking image already used on ANOTHER task of the same team.
  if (phash) {
    const candidates = await prisma.evidenceFile.findMany({
      where: {
        taskId: { not: evidence.taskId },
        perceptualHash: { not: null },
        task: { project: { teamId: evidence.task.project.teamId } },
      },
      select: { taskId: true, perceptualHash: true },
    });
    const match = candidates.find((c) => isNearDuplicate(phash, c.perceptualHash));
    if (match) {
      const distance = hammingDistance(phash, match.perceptualHash);
      await createAnomalyIfNew({
        taskId: evidence.taskId,
        type: "DUPLICATE_UPLOAD",
        severity: "HIGH",
        score: 85,
        message: `Image looks the same as evidence on task #${match.taskId} (perceptual distance ${distance}/64)`,
        details: { matchedTaskId: match.taskId, distance, threshold: 6 },
      });
    }
  }

  // EXIF date earlier than the task itself.
  const finding = evaluateEvidenceTime({ exifTakenAt, taskCreatedAt: evidence.task.createdAt });
  if (finding) await createAnomalyIfNew({ taskId: evidence.taskId, ...finding });
}

// 4. IDLE_MEMBER: a member who has held open tasks for 7+ days with no activity in those 7 days.
// Activity is matched by user id: time logged, a timer started, evidence uploaded or a task moved.
async function checkIdleMembers(now = new Date()) {
  const cutoff = new Date(now.getTime() - IDLE_DAYS * 24 * 60 * 60 * 1000);
  const openTasks = await prisma.task.findMany({
    where: { status: { in: ["TODO", "IN_PROGRESS"] }, assignedToId: { not: null } },
    select: { id: true, assignedToId: true, assignedAt: true, createdAt: true },
  });

  // Group the open tasks by the person holding them.
  const byUser = new Map();
  for (const t of openTasks) {
    if (!byUser.has(t.assignedToId)) byUser.set(t.assignedToId, []);
    byUser.get(t.assignedToId).push(t);
  }

  const flagged = [];
  for (const [userId, tasks] of byUser) {
    const counts = await Promise.all([
      prisma.timeLog.count({ where: { userId, loggedAt: { gte: cutoff } } }),
      prisma.runningTimer.count({ where: { userId, startedAt: { gte: cutoff } } }),
      prisma.evidenceFile.count({ where: { uploadedById: userId, uploadedAt: { gte: cutoff } } }),
      prisma.taskStatusChange.count({ where: { changedById: userId, changedAt: { gte: cutoff } } }),
    ]);
    const activityCount = counts.reduce((a, b) => a + b, 0);

    const finding = ruleIdleMember({ openTasks: tasks, activityCount, now });
    if (finding) flagged.push(await createAnomalyIfNew(finding));
  }
  return flagged;
}

const RULE_REGISTRY = [checkNoEvidence, checkSpeedAnomaly, checkUnsupportedHours];

async function runAllRulesForTask(taskId) {
  const results = [];
  for (const rule of RULE_REGISTRY) {
    const res = await rule(taskId);
    if (res) results.push(res);
  }
  return results;
}

// When evidence is uploaded (or approved), close any open NO_EVIDENCE anomaly for the task.
async function autoResolveOnUpload(taskId) {
  await prisma.anomalyLog.updateMany({
    where: { taskId, type: "NO_EVIDENCE", resolved: false },
    data: { resolved: true },
  });
}

module.exports = {
  createAnomalyIfNew,
  checkBulkClosure,
  verifyEvidenceFile,
  checkNoEvidence,
  checkSpeedAnomaly,
  checkDailyHours,
  checkUnsupportedHours,
  checkDuplicateUpload,
  checkIdleMembers,
  runAllRulesForTask,
  autoResolveOnUpload,
};
