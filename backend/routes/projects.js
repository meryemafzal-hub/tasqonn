// Project routes: list by team, create, view with team + members.
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);

// GET /api/projects?teamId=... → projects for a team.
router.get("/", async (req, res) => {
  try {
    const teamId = req.query.teamId ? Number(req.query.teamId) : undefined;

    const projects = await prisma.project.findMany({
      where: teamId ? { teamId } : undefined,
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
    res.json(project);
  } catch (err) {
    console.error("get project error:", err);
    res.status(500).json({ error: "Failed to fetch project" });
  }
});

module.exports = router;
