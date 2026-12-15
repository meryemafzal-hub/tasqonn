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

const router = express.Router();

router.use(requireAuth);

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

    // Authorization: assignee, or a supervisor of the task's team.
    const isAssignee = task.assignedToId === req.user.id;
    const isSupervisor =
      ["SUPERVISOR", "ADMIN"].includes(req.user.role) &&
      (await isTeamSupervisor(req.user.id, task.project.teamId));

    if (!isAssignee && !isSupervisor) {
      return res
        .status(403)
        .json({ error: "You cannot log time on this task" });
    }

    const log = await prisma.timeLog.create({
      data: {
        taskId: Number(taskId),
        userId: req.user.id,
        hours: numericHours,
        note: note || null,
        workDate: day,
      },
      include: { user: { select: { id: true, name: true } } },
    });

    await checkDailyHours({
      taskId: log.taskId,
      userId: req.user.id,
      memberName: log.user.name,
      workDate: day,
    });
    await checkUnsupportedHours(log.taskId); // the task may already be DONE

    res.status(201).json(log);
  } catch (err) {
    console.error("create timelog error:", err);
    res.status(500).json({ error: "Failed to log time" });
  }
});

// GET /api/timelogs?taskId=... → logs for a task (newest first).
router.get("/", async (req, res) => {
  try {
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
    const projectId = req.query.projectId ? Number(req.query.projectId) : undefined;
    if (!projectId) {
      return res.status(400).json({ error: "projectId is required" });
    }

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
