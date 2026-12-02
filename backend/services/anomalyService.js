// Anomaly detection service — pluggable rule registry.
// Rules: NO_EVIDENCE, SPEED_ANOMALY, DUPLICATE_UPLOAD, IDLE_MEMBER.
const prisma = require("../prisma/client");

async function createAnomalyIfNew({ taskId, type, severity, message }) {
  const existing = await prisma.anomalyLog.findFirst({
    where: { taskId, type, resolved: false },
  });
  if (existing) return existing;

  return prisma.anomalyLog.create({
    data: { taskId, type, severity, message },
  });
}

// 1. NO_EVIDENCE: Task marked DONE with zero evidence files.
async function checkNoEvidence(taskId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task || task.status !== "DONE") return null;

  const evidenceCount = await prisma.evidenceFile.count({ where: { taskId } });
  if (evidenceCount > 0) return null;

  return createAnomalyIfNew({
    taskId,
    type: "NO_EVIDENCE",
    severity: "MEDIUM",
    message: "Task marked DONE without any evidence uploaded",
  });
}

// 2. SPEED_ANOMALY: Task marked DONE suspiciously fast (< 5 mins from creation and < 0.25h logged).
async function checkSpeedAnomaly(taskId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task || task.status !== "DONE") return null;

  const ageMinutes = (Date.now() - new Date(task.createdAt).getTime()) / 60000;
  const logs = await prisma.timeLog.aggregate({
    where: { taskId },
    _sum: { hours: true },
  });
  const totalHours = logs._sum.hours || 0;

  if (ageMinutes < 5 && totalHours < 0.25) {
    return createAnomalyIfNew({
      taskId,
      type: "SPEED_ANOMALY",
      severity: "HIGH",
      message: `Task completed in ${Math.max(1, Math.round(ageMinutes))}m with ${totalHours}h logged`,
    });
  }
  return null;
}

// 3. DUPLICATE_UPLOAD: Same fileHash uploaded on a different task.
async function checkDuplicateUpload(taskId, fileHash) {
  if (!fileHash) return null;

  const duplicate = await prisma.evidenceFile.findFirst({
    where: { fileHash, taskId: { not: taskId } },
  });
  if (!duplicate) return null;

  return createAnomalyIfNew({
    taskId,
    type: "DUPLICATE_UPLOAD",
    severity: "HIGH",
    message: `Duplicate evidence file detected (matches task #${duplicate.taskId})`,
  });
}

// 4. IDLE_MEMBER: Member with open tasks and zero activity in the last 7 days.
async function checkIdleMembers() {
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const openTasks = await prisma.task.findMany({
    where: { status: { in: ["TODO", "IN_PROGRESS"] }, assignedToId: { not: null } },
    select: { id: true, assignedToId: true, assignedTo: { select: { name: true } } },
  });

  const flagged = [];
  const checkedUsers = new Set();

  for (const t of openTasks) {
    if (checkedUsers.has(t.assignedToId)) continue;
    checkedUsers.add(t.assignedToId);

    const [recentLogs, recentEvidence, recentActivity] = await Promise.all([
      prisma.timeLog.count({ where: { userId: t.assignedToId, loggedAt: { gte: cutoff } } }),
      prisma.evidenceFile.count({ where: { uploadedById: t.assignedToId, uploadedAt: { gte: cutoff } } }),
      prisma.activityLog.count({
        where: { actorName: t.assignedTo?.name || "", createdAt: { gte: cutoff } },
      }),
    ]);

    if (recentLogs === 0 && recentEvidence === 0 && recentActivity === 0) {
      const anomaly = await createAnomalyIfNew({
        taskId: t.id,
        type: "IDLE_MEMBER",
        severity: "LOW",
        message: "Assigned member has no logged activity in the last 7 days",
      });
      flagged.push(anomaly);
    }
  }
  return flagged;
}

const RULE_REGISTRY = [checkNoEvidence, checkSpeedAnomaly];

async function runAllRulesForTask(taskId) {
  const results = [];
  for (const rule of RULE_REGISTRY) {
    const res = await rule(taskId);
    if (res) results.push(res);
  }
  return results;
}

// When evidence is uploaded, close any open NO_EVIDENCE anomaly for the task.
async function autoResolveOnUpload(taskId) {
  await prisma.anomalyLog.updateMany({
    where: { taskId, type: "NO_EVIDENCE", resolved: false },
    data: { resolved: true },
  });
}

module.exports = {
  checkNoEvidence,
  checkSpeedAnomaly,
  checkDuplicateUpload,
  checkIdleMembers,
  runAllRulesForTask,
  autoResolveOnUpload,
};
