// Anomaly listing + resolution routes.
const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const {
  supervisedTeamIds,
  canAccessTeam,
  canSuperviseTeam,
  getProjectTeamId,
} = require("../services/access");
const { checkIdleMembers } = require("../services/anomalyService");
const { appendAudit } = require("../services/audit");
const { emitActivity } = require("../services/activityFeed");
const { notify, reviewerIds } = require("../services/notifications");
const { cleanExplanation, LENGTH_RULE } = require("../services/reviewText");

// Supervisor verdict on a flag; used to measure precision on real pilot data.
const VALID_RESOLUTIONS = ["TRUE_POSITIVE", "FALSE_POSITIVE"];

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers

router.use(requireAuth);

// GET /api/anomalies?projectId=&resolved=false → anomalies.
// With projectId: that project only.
// Without projectId: all teams the current user supervises (every team for an ADMIN, who
// is the fallback reviewer when a team's only supervisor is the one being flagged).
router.get("/", async (req, res) => {
  try {
    const projectId = req.query.projectId ? Number(req.query.projectId) : undefined;

    // resolved defaults to false unless explicitly "true" / "all".
    let resolvedFilter = { resolved: false };
    if (req.query.resolved === "true") resolvedFilter = { resolved: true };
    if (req.query.resolved === "all") resolvedFilter = {};

    // Scope: a single project, or everything under the user's supervised teams.
    let scopeFilter;
    if (projectId) {
      const teamId = await getProjectTeamId(projectId);
      if (teamId === null) return res.status(404).json({ error: "Project not found" });
      if (!(await canAccessTeam(req.user, teamId))) {
        return res.status(403).json({ error: "Forbidden: not your team" });
      }
      scopeFilter = { task: { projectId } };
    } else {
      const teamIds = await supervisedTeamIds(req.user.id);
      scopeFilter =
        req.user.role === "ADMIN" ? {} : { task: { project: { teamId: { in: teamIds } } } };
    }

    const anomalies = await prisma.anomalyLog.findMany({
      where: {
        ...resolvedFilter,
        ...scopeFilter,
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            assignedToId: true,
            project: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { detectedAt: "desc" },
    });

    res.json(anomalies);
  } catch (err) {
    console.error("list anomalies error:", err);
    res.status(500).json({ error: "Failed to fetch anomalies" });
  }
});

// GET /api/anomalies/mine → unresolved anomalies across all teams the
// current supervisor oversees.
router.get("/mine", async (req, res) => {
  try {
    const teamIds = await supervisedTeamIds(req.user.id);

    const anomalies = await prisma.anomalyLog.findMany({
      where: {
        resolved: false,
        task: { project: { teamId: { in: teamIds } } },
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            project: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { detectedAt: "desc" },
    });

    res.json(anomalies);
  } catch (err) {
    console.error("list my anomalies error:", err);
    res.status(500).json({ error: "Failed to fetch anomalies" });
  }
});

// PATCH /api/anomalies/:id/resolve → supervisor marks an anomaly resolved.
// Nobody may close a flag on their own task; another supervisor or an ADMIN must do it.
router.patch("/:id/resolve", async (req, res) => {
  try {
    const anomaly = await prisma.anomalyLog.findUnique({
      where: { id: Number(req.params.id) },
      include: { task: { select: { title: true, projectId: true, assignedToId: true, project: { select: { teamId: true } } } } },
    });
    if (!anomaly) return res.status(404).json({ error: "Anomaly not found" });
    if (!(await canSuperviseTeam(req.user, anomaly.task.project.teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }
    if (anomaly.task.assignedToId === req.user.id) {
      return res.status(403).json({ error: "You cannot close a flag on your own task" });
    }

    const resolution = VALID_RESOLUTIONS.includes(req.body && req.body.resolution)
      ? req.body.resolution
      : null;
    const updated = await prisma.anomalyLog.update({
      where: { id: anomaly.id },
      data: { resolved: true, resolution },
    });
    await appendAudit({
      actorId: req.user.id,
      action: "anomaly.resolved",
      entity: "AnomalyLog",
      entityId: anomaly.id,
      payload: { resolution },
    });
    if (!anomaly.resolved) {
      const verdict =
        resolution === "FALSE_POSITIVE"
          ? "closed as a false alarm"
          : resolution === "TRUE_POSITIVE"
            ? "confirmed as a real issue"
            : "closed";
      await notify({
        userIds: [anomaly.task.assignedToId],
        actorId: req.user.id,
        type: "FLAG_DECIDED",
        message: `${anomaly.appealText ? "Your appeal was reviewed. The" : "A"} flag on "${anomaly.task.title}" was ${verdict}`,
        taskId: anomaly.taskId,
        projectId: anomaly.task.projectId,
      });
    }
    res.json(updated);
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ error: "Anomaly not found" });
    }
    console.error("resolve anomaly error:", err);
    res.status(500).json({ error: "Failed to resolve anomaly" });
  }
});

// POST /api/anomalies/:id/appeal { text } → the task's assignee explains an open flag.
// One appeal per flag. It does not close the flag or change the risk score: the supervisor
// reads it and still decides between "real issue" and "false alarm".
router.post("/:id/appeal", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const anomaly = await prisma.anomalyLog.findUnique({
      where: { id },
      include: {
        task: {
          select: {
            title: true,
            projectId: true,
            assignedToId: true,
            project: { select: { teamId: true } },
          },
        },
      },
    });
    if (!anomaly) return res.status(404).json({ error: "Anomaly not found" });
    if (!(await canAccessTeam(req.user, anomaly.task.project.teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }
    if (anomaly.task.assignedToId !== req.user.id) {
      return res.status(403).json({ error: "Only the task assignee can appeal a flag" });
    }

    const appealText = cleanExplanation(req.body?.text);
    if (!appealText) {
      return res.status(400).json({ error: `Explain why the flag is wrong (${LENGTH_RULE})` });
    }

    // The conditions are part of the update, so two clicks at once cannot both succeed.
    const { count } = await prisma.anomalyLog.updateMany({
      where: { id, resolved: false, appealText: null },
      data: { appealText, appealedAt: new Date() },
    });
    if (count === 0) {
      return res.status(409).json({ error: "This flag is already closed or already appealed" });
    }

    await appendAudit({
      actorId: req.user.id,
      action: "anomaly.appealed",
      entity: "AnomalyLog",
      entityId: id,
      payload: { appealText },
    });
    const actor = await prisma.user.findUnique({ where: { id: req.user.id }, select: { name: true } });
    const activity = await prisma.activityLog.create({
      data: {
        taskId: anomaly.taskId,
        projectId: anomaly.task.projectId,
        title: anomaly.task.title,
        action: "appealed a flag",
        actorName: actor?.name || "Someone",
      },
    });
    await emitActivity(req.app.get("io"), activity);
    await notify({
      userIds: await reviewerIds(anomaly.task.project.teamId, req.user.id),
      actorId: req.user.id,
      type: "APPEAL_SENT",
      message: `${activity.actorName} appealed a flag on "${anomaly.task.title}"`,
      taskId: anomaly.taskId,
      projectId: anomaly.task.projectId,
    });

    res.status(201).json(await prisma.anomalyLog.findUnique({ where: { id } }));
  } catch (err) {
    console.error("appeal anomaly error:", err);
    res.status(500).json({ error: "Failed to save the appeal" });
  }
});

// POST /api/anomalies/scan-idle -> run IDLE_MEMBER scan on demand.
router.post("/scan-idle", async (req, res) => {
  try {
    // Allowed for ADMIN and for anyone who supervises at least one team.
    const teamIds = await supervisedTeamIds(req.user.id);
    if (req.user.role !== "ADMIN" && teamIds.length === 0) {
      return res.status(403).json({ error: "Only a team supervisor can run the idle scan" });
    }
    const flagged = await checkIdleMembers();

    // The scan covers every team, but only report back the ones this user supervises.
    const mine = await prisma.anomalyLog.findMany({
      where: {
        id: { in: flagged.map((a) => a.id) },
        ...(req.user.role === "ADMIN" ? {} : { task: { project: { teamId: { in: teamIds } } } }),
      },
    });
    res.json({ flaggedCount: mine.length, anomalies: mine });
  } catch (err) {
    console.error("scan-idle error:", err);
    res.status(500).json({ error: "Failed to run idle scan" });
  }
});

module.exports = router;
