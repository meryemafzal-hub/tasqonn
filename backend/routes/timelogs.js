// Time logging routes.
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const {
  getTaskWithTeam,
  isTeamSupervisor,
  canAccessTeam,
  accessibleTeamIds,
  getProjectTeamId,
} = require("../services/access");
const { checkDailyHours, checkUnsupportedHours } = require("../services/anomalyService");
const { cleanWorkDate, toDateText } = require("../services/workDate");
const { timerToLog } = require("../services/timer");
const { runAutomation } = require("../services/automation");
const { isValidId } = require("../middleware/validateIds");
const { cleanText, MAX_LENGTH } = require("../services/inputRules");

const router = express.Router();

router.use(requireAuth);

// May this user log time on the task? The assignee, or a supervisor of the task's team.
async function canLogTime(user, task) {
  if (!task) return false;
  if (task.assignedToId === user.id) return true;
  if (!["SUPERVISOR", "ADMIN"].includes(user.role)) return false;
  return await isTeamSupervisor(user.id, task.project.teamId);
}

// After any new time log: re-check the day's total and the task's support for its hours.
async function checkHoursAfterLog(log) {
  await checkDailyHours({ taskId: log.taskId, userId: log.userId, memberName: log.user.name, workDate: log.workDate });
  await checkUnsupportedHours(log.taskId); // the task may already be DONE
}

// POST /api/timelogs → log hours against a task.
// MEMBER: only tasks assigned to them.
// SUPERVISOR: any task in a project of a team they supervise.
// workDate ("YYYY-MM-DD", default today) is the day the work was done.
router.post("/", async (req, res) => {
  try {
    const { taskId, hours, note, workDate } = req.body;

    if (!taskId || hours == null) {
      return res.status(400).json({ error: "taskId and hours are required" });
    }
    if (!isValidId(taskId)) return res.status(400).json({ error: "taskId must be a positive whole number" });
    const cleanNote = cleanText(note, { field: "note", max: MAX_LENGTH.note });
    if (cleanNote.error) return res.status(400).json({ error: cleanNote.error });
    const numericHours = Number(hours);
    if (Number.isNaN(numericHours) || numericHours <= 0) {
      return res.status(400).json({ error: "hours must be a positive number" });
    }
    if (numericHours > 24) {
      return res.status(400).json({ error: "One log covers one day, so it cannot be more than 24 hours" });
    }
    const day = workDate === undefined ? toDateText(new Date()) : cleanWorkDate(workDate);
    if (!day) {
      return res.status(400).json({ error: "workDate must be a real date (YYYY-MM-DD), not in the future" });
    }

    const task = await getTaskWithTeam(Number(taskId));
    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }

    if (!(await canLogTime(req.user, task))) {
      return res
        .status(403)
        .json({ error: "You cannot log time on this task" });
    }

    const log = await prisma.timeLog.create({
      data: {
        taskId: Number(taskId),
        userId: req.user.id,
        hours: numericHours,
        note: cleanNote.value,
        workDate: day,
      },
      include: { user: { select: { id: true, name: true } } },
    });

    await checkHoursAfterLog(log);

    res.status(201).json(log);
  } catch (err) {
    console.error("create timelog error:", err);
    res.status(500).json({ error: "Failed to log time" });
  }
});

// ---------- Start/stop timer ----------
// One running timer per person. Stopping it creates a time log with source "TIMER".

const TIMER_INCLUDE = {
  task: { select: { id: true, title: true, projectId: true, project: { select: { teamId: true } } } },
};

// GET /api/timelogs/timer -> my running timer, or null.
router.get("/timer", async (req, res) => {
  try {
    const timer = await prisma.runningTimer.findUnique({ where: { userId: req.user.id }, include: TIMER_INCLUDE });
    res.json(timer);
  } catch (err) {
    console.error("get timer error:", err);
    res.status(500).json({ error: "Failed to load the timer" });
  }
});

// POST /api/timelogs/timer/start { taskId } -> start a timer on a task I may log time on.
router.post("/timer/start", async (req, res) => {
  try {
    if (!isValidId(req.body.taskId)) return res.status(400).json({ error: "taskId must be a positive whole number" });
    const task = await getTaskWithTeam(Number(req.body.taskId));
    if (!task) return res.status(404).json({ error: "Task not found" });
    if (!(await canLogTime(req.user, task))) {
      return res.status(403).json({ error: "You cannot log time on this task" });
    }
    if (task.status === "DONE") {
      return res.status(400).json({ error: "This task is already DONE" });
    }
    const running = await prisma.runningTimer.findUnique({ where: { userId: req.user.id }, include: TIMER_INCLUDE });
    if (running) {
      return res.status(409).json({ error: `A timer is already running on "${running.task.title}". Stop it first.`, timer: running });
    }

    const timer = await prisma.runningTimer.create({
      data: { userId: req.user.id, taskId: task.id },
      include: TIMER_INCLUDE,
    });
    // Automation: starting a timer on a To Do task means work has started.
    const me = await prisma.user.findUnique({ where: { id: req.user.id }, select: { name: true } });
    await runAutomation({ event: "TIMER_STARTED", taskId: task.id, actorName: me?.name || "someone", io: req.app.get("io") });
    res.status(201).json(timer);
  } catch (err) {
    // Two quick clicks: the second insert hits the one-timer-per-person rule.
    if (err.code === "P2002") return res.status(409).json({ error: "A timer is already running" });
    console.error("start timer error:", err);
    res.status(500).json({ error: "Failed to start the timer" });
  }
});

// POST /api/timelogs/timer/stop { note? } -> stop my timer and log the measured time.
router.post("/timer/stop", async (req, res) => {
  try {
    const timer = await prisma.runningTimer.findUnique({ where: { userId: req.user.id }, include: TIMER_INCLUDE });
    if (!timer) return res.status(404).json({ error: "No timer is running" });
    const stopNote = cleanText(req.body?.note, { field: "note", max: MAX_LENGTH.note });
    if (stopNote.error) return res.status(400).json({ error: stopNote.error });

    // The person may have left the team or been unassigned while the timer ran.
    const task = await getTaskWithTeam(timer.taskId);
    if (!(await canLogTime(req.user, task))) {
      await prisma.runningTimer.delete({ where: { id: timer.id } });
      return res.status(403).json({ error: "You can no longer log time on this task, so the timer was discarded" });
    }

    const endedAt = new Date();
    const result = timerToLog(timer.startedAt, endedAt);
    if (result.error === "TOO_SHORT") {
      await prisma.runningTimer.delete({ where: { id: timer.id } });
      return res.json({ logged: false, message: result.message });
    }
    if (result.error) return res.status(400).json({ error: result.message, code: result.error });

    // Create the log and remove the timer together, so a timer is never logged twice.
    const [log] = await prisma.$transaction([
      prisma.timeLog.create({
        data: {
          taskId: timer.taskId,
          userId: req.user.id,
          hours: result.hours,
          note: stopNote.value,
          workDate: result.workDate,
          source: "TIMER",
          startedAt: timer.startedAt,
          endedAt,
        },
        include: { user: { select: { id: true, name: true } } },
      }),
      prisma.runningTimer.delete({ where: { id: timer.id } }),
    ]);

    await checkHoursAfterLog(log);
    res.status(201).json({ logged: true, log });
  } catch (err) {
    console.error("stop timer error:", err);
    res.status(500).json({ error: "Failed to stop the timer" });
  }
});

// DELETE /api/timelogs/timer -> throw my running timer away without logging anything.
router.delete("/timer", async (req, res) => {
  try {
    const { count } = await prisma.runningTimer.deleteMany({ where: { userId: req.user.id } });
    if (count === 0) return res.status(404).json({ error: "No timer is running" });
    res.json({ ok: true });
  } catch (err) {
    console.error("discard timer error:", err);
    res.status(500).json({ error: "Failed to discard the timer" });
  }
});

// GET /api/timelogs?taskId=... → logs for a task (newest first).
router.get("/", async (req, res) => {
  try {
    if (req.query.taskId && !isValidId(req.query.taskId)) {
      return res.status(400).json({ error: "taskId must be a positive whole number" });
    }
    const taskId = req.query.taskId ? Number(req.query.taskId) : undefined;

    // One task: the user must belong to its team. No task: only logs of the user's teams.
    const where = {};
    if (taskId) {
      const task = await getTaskWithTeam(taskId);
      if (!task) return res.status(404).json({ error: "Task not found" });
      if (!(await canAccessTeam(req.user, task.project.teamId))) {
        return res.status(403).json({ error: "Forbidden: not your team" });
      }
      where.taskId = taskId;
    } else {
      const teamIds = await accessibleTeamIds(req.user);
      if (teamIds) where.task = { project: { teamId: { in: teamIds } } };
    }

    const logs = await prisma.timeLog.findMany({
      where,
      include: { user: { select: { id: true, name: true } } },
      orderBy: { loggedAt: "desc" },
    });

    res.json(logs);
  } catch (err) {
    console.error("list timelogs error:", err);
    res.status(500).json({ error: "Failed to fetch time logs" });
  }
});

// GET /api/timelogs/summary?projectId=... → total hours per user for a project.
router.get("/summary", async (req, res) => {
  try {
    if (!isValidId(req.query.projectId)) {
      return res.status(400).json({ error: "projectId is required (a positive whole number)" });
    }
    const projectId = Number(req.query.projectId);

    const teamId = await getProjectTeamId(projectId);
    if (teamId === null) return res.status(404).json({ error: "Project not found" });
    if (!(await canAccessTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }

    // Group all time logs on this project's tasks by user.
    const grouped = await prisma.timeLog.groupBy({
      by: ["userId"],
      where: { task: { projectId } },
      _sum: { hours: true },
    });

    // Attach user names for display.
    const userIds = grouped.map((g) => g.userId);
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true },
    });
    const nameById = Object.fromEntries(users.map((u) => [u.id, u.name]));

    const summary = grouped.map((g) => ({
      userId: g.userId,
      userName: nameById[g.userId] || "Unknown",
      totalHours: g._sum.hours || 0,
    }));

    res.json(summary);
  } catch (err) {
    console.error("timelog summary error:", err);
    res.status(500).json({ error: "Failed to build time summary" });
  }
});

module.exports = router;
