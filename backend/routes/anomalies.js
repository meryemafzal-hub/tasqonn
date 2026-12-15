// Anomaly listing + resolution routes.
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
  supervisedTeamIds,
  canAccessTeam,
  canSuperviseTeam,
  getProjectTeamId,
} = require("../services/access");
const { checkIdleMembers } = require("../services/anomalyService");
const { appendAudit } = require("../services/audit");

// Supervisor verdict on a flag; used to measure precision on real pilot data.
const VALID_RESOLUTIONS = ["TRUE_POSITIVE", "FALSE_POSITIVE"];

const router = express.Router();

router.use(requireAuth);

// GET /api/anomalies?projectId=&resolved=false → anomalies.
// With projectId: that project only.
// Without projectId: all teams the current user supervises.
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
      scopeFilter = { task: { project: { teamId: { in: teamIds } } } };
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
router.patch("/:id/resolve", requireRole("SUPERVISOR", "ADMIN"), async (req, res) => {
  try {
    const anomaly = await prisma.anomalyLog.findUnique({
      where: { id: Number(req.params.id) },
      include: { task: { select: { project: { select: { teamId: true } } } } },
    });
    if (!anomaly) return res.status(404).json({ error: "Anomaly not found" });
    if (!(await canSuperviseTeam(req.user, anomaly.task.project.teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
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
    res.json(updated);
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ error: "Anomaly not found" });
    }
    console.error("resolve anomaly error:", err);
    res.status(500).json({ error: "Failed to resolve anomaly" });
  }
});

// PATCH /api/anomalies/:id/reopen → undo a resolve (e.g. it was clicked by accident).
router.patch("/:id/reopen", requireRole("SUPERVISOR", "ADMIN"), async (req, res) => {
  try {
    const anomaly = await prisma.anomalyLog.findUnique({
      where: { id: Number(req.params.id) },
      include: { task: { select: { project: { select: { teamId: true } } } } },
    });
    if (!anomaly) return res.status(404).json({ error: "Anomaly not found" });
    if (!(await canSuperviseTeam(req.user, anomaly.task.project.teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }

    const updated = await prisma.anomalyLog.update({
      where: { id: anomaly.id },
      data: { resolved: false, resolution: null },
    });
    await appendAudit({
      actorId: req.user.id,
      action: "anomaly.reopened",
      entity: "AnomalyLog",
      entityId: anomaly.id,
      payload: {},
    });
    res.json(updated);
  } catch (err) {
    console.error("reopen anomaly error:", err);
    res.status(500).json({ error: "Failed to reopen anomaly" });
  }
});

// POST /api/anomalies/scan-idle -> run IDLE_MEMBER scan on demand.
router.post("/scan-idle", requireRole("SUPERVISOR", "ADMIN"), async (req, res) => {
  try {
    const flagged = await checkIdleMembers();

    // The scan covers every team, but only report back the ones this user supervises.
    const teamIds = await supervisedTeamIds(req.user.id);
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
