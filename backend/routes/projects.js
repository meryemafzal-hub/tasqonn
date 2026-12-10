// Project routes: list by team, create, view with team + members.
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth, requireRole } = require("../middleware/auth");
const { canAccessTeam, canSuperviseTeam, accessibleTeamIds } = require("../services/access");

const router = express.Router();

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

    res.json(projects);
  } catch (err) {
    console.error("list projects error:", err);
    res.status(500).json({ error: "Failed to fetch projects" });
  }
});

// POST /api/projects → create a project inside a team.
router.post("/", requireRole("SUPERVISOR", "ADMIN"), async (req, res) => {
  try {
    const { name, description, teamId } = req.body;
    if (!name || !teamId) {
      return res.status(400).json({ error: "name and teamId are required" });
    }

    if (!(await canSuperviseTeam(req.user, Number(teamId)))) {
      return res.status(403).json({ error: "Only a supervisor of this team can create projects" });
    }

    const project = await prisma.project.create({
      data: {
        name,
        description: description || null,
        teamId: Number(teamId),
      },
      include: { _count: { select: { tasks: true } } },
    });

    res.status(201).json(project);
  } catch (err) {
    if (err.code === "P2003") {
      return res.status(404).json({ error: "Team not found" });
    }
    console.error("create project error:", err);
    res.status(500).json({ error: "Failed to create project" });
  }
});

// GET /api/projects/:id → project + team + team members.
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
    res.json(project);
  } catch (err) {
    console.error("get project error:", err);
    res.status(500).json({ error: "Failed to fetch project" });
  }
});

module.exports = router;
