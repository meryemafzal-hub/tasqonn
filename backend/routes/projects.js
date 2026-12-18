// Project routes: list by team, create, view with team + members.
const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const crypto = require("crypto");
const { requireAuth } = require("../middleware/auth");
const { canAccessTeam, canSuperviseTeam, accessibleTeamIds } = require("../services/access");
const { AUTOMATION_RULES } = require("../services/automation");
const { cleanText, cleanDate, MAX_LENGTH } = require("../services/inputRules");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers

// Never send the webhook secret to the browser; say whether one exists instead.
function publicProject(project) {
  const { githubWebhookSecret, ...rest } = project;
  return { ...rest, hasGithubSecret: Boolean(githubWebhookSecret) };
}

router.use(requireAuth);

// GET /api/projects?teamId=... → projects for a team.
router.get("/", async (req, res) => {
  try {
    const teamId = req.query.teamId ? Number(req.query.teamId) : undefined;

    // A specific team: the user must belong to it. No team: only the user's own teams.
    let where;
    if (teamId) {
      if (!(await canAccessTeam(req.user, teamId))) {
        return res.status(403).json({ error: "Forbidden: not your team" });
      }
      where = { teamId };
    } else {
      const teamIds = await accessibleTeamIds(req.user);
      where = teamIds ? { teamId: { in: teamIds } } : undefined;
    }

    const projects = await prisma.project.findMany({
      where,
      include: { _count: { select: { tasks: true } } },
      orderBy: { createdAt: "desc" },
    });

    res.json(projects.map(publicProject));
  } catch (err) {
    console.error("list projects error:", err);
    res.status(500).json({ error: "Failed to fetch projects" });
  }
});

// POST /api/projects → create a project inside a team.
router.post("/", async (req, res) => {
  try {
    const { teamId } = req.body;
    if (!req.body.name || !teamId) {
      return res.status(400).json({ error: "name and teamId are required" });
    }
    const name = cleanText(req.body.name, { field: "name", max: MAX_LENGTH.name, required: true });
    const description = cleanText(req.body.description, { field: "description", max: MAX_LENGTH.description });
    const invalid = name.error || description.error;
    if (invalid) return res.status(400).json({ error: invalid });

    if (!(await canSuperviseTeam(req.user, Number(teamId)))) {
      return res.status(403).json({ error: "Only a supervisor of this team can create projects" });
    }

    const project = await prisma.project.create({
      data: {
        name: name.value,
        description: description.value,
        teamId: Number(teamId),
      },
      include: { _count: { select: { tasks: true } } },
    });

    res.status(201).json(publicProject(project));
  } catch (err) {
    if (err.code === "P2003") {
      return res.status(404).json({ error: "Team not found" });
    }
    console.error("create project error:", err);
    res.status(500).json({ error: "Failed to create project" });
  }
});

// GET /api/projects/:id → project + team + team members.
// GET /api/projects/automation-rules → the fixed automation rules, as shown in the settings tab.
router.get("/automation-rules", (req, res) => {
  res.json(AUTOMATION_RULES);
});

router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        team: {
          include: {
            members: {
              include: {
                user: { select: { id: true, name: true, email: true, role: true } },
              },
            },
          },
        },
      },
    });

    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }
    if (!(await canAccessTeam(req.user, project.teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }
    res.json(publicProject(project));
  } catch (err) {
    console.error("get project error:", err);
    res.status(500).json({ error: "Failed to fetch project" });
  }
});

// PATCH /api/projects/:id/settings → GitHub repo + "evidence required" switch (team supervisor only).
// Body: { githubRepo?: "owner/name", enforceEvidence?: boolean, automationEnabled?: boolean, regenerateSecret?: boolean }
// A newly generated webhook secret is returned ONCE; paste it into the GitHub webhook settings.
router.patch("/:id/settings", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) return res.status(404).json({ error: "Project not found" });
    if (!(await canSuperviseTeam(req.user, project.teamId))) {
      return res.status(403).json({ error: "Only a supervisor of this team can change project settings" });
    }

    const data = {};
    if (req.body.githubRepo !== undefined) {
      const repo = String(req.body.githubRepo || "").trim();
      if (repo && !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
        return res.status(400).json({ error: 'githubRepo must look like "owner/name"' });
      }
      data.githubRepo = repo || null;
    }
    if (req.body.enforceEvidence !== undefined) {
      data.enforceEvidence = Boolean(req.body.enforceEvidence);
    }
    if (req.body.automationEnabled !== undefined) {
      data.automationEnabled = Boolean(req.body.automationEnabled);
    }
    let newSecret = null;
    if (req.body.regenerateSecret || (data.githubRepo && !project.githubWebhookSecret)) {
      newSecret = crypto.randomBytes(24).toString("hex");
      data.githubWebhookSecret = newSecret;
    }
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: "No valid settings sent" });
    }

    const updated = await prisma.project.update({ where: { id }, data });
    res.json({
      ...publicProject(updated),
      webhookPath: `/api/github/webhook/${id}`,
      webhookSecret: newSecret, // null unless a new one was generated just now
    });
  } catch (err) {
    console.error("project settings error:", err);
    res.status(500).json({ error: "Failed to update project settings" });
  }
});

module.exports = router;
