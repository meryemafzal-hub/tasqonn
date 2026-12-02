// Anomaly listing + resolution routes.
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth, requireRole } = require("../middleware/auth");
const { supervisedTeamIds } = require("../services/access");
const { checkIdleMembers } = require("../services/anomalyService");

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
    const updated = await prisma.anomalyLog.update({
      where: { id: Number(req.params.id) },
      data: { resolved: true },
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

// POST /api/anomalies/scan-idle -> run IDLE_MEMBER scan on demand.
router.post("/scan-idle", requireRole("SUPERVISOR", "ADMIN"), async (req, res) => {
  try {
    const flagged = await checkIdleMembers();
    res.json({ flaggedCount: flagged.length, anomalies: flagged });
  } catch (err) {
    console.error("scan-idle error:", err);
    res.status(500).json({ error: "Failed to run idle scan" });
  }
});

module.exports = router;
