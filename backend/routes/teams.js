// Team routes: list my teams, create a team, view a team, add members.
const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const { requireAuth, requireRole } = require("../middleware/auth");
const { canAccessTeam, canSuperviseTeam } = require("../services/access");
const { cleanText, cleanDate, MAX_LENGTH } = require("../services/inputRules");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers

// All team routes need a logged-in user.
router.use(requireAuth);

// GET /api/teams → teams the current user belongs to.
router.get("/", async (req, res) => {
  try {
    const teams = await prisma.team.findMany({
      where: { members: { some: { userId: req.user.id } } },
      include: { _count: { select: { members: true, projects: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json(teams);
  } catch (err) {
    console.error("list teams error:", err);
    res.status(500).json({ error: "Failed to fetch teams" });
  }
});

// POST /api/teams → create a team; creator becomes a SUPERVISOR member.
router.post("/", requireRole("SUPERVISOR", "ADMIN"), async (req, res) => {
  try {
    const name = cleanText(req.body.name, { field: "name", max: MAX_LENGTH.name, required: true });
    const description = cleanText(req.body.description, { field: "description", max: MAX_LENGTH.description });
    const invalid = name.error || description.error;
    if (invalid) return res.status(400).json({ error: invalid });

    const team = await prisma.team.create({
      data: {
        name: name.value,
        description: description.value,
        members: {
          create: { userId: req.user.id, roleInTeam: "SUPERVISOR" },
        },
      },
      include: { _count: { select: { members: true, projects: true } } },
    });

    res.status(201).json(team);
  } catch (err) {
    console.error("create team error:", err);
    res.status(500).json({ error: "Failed to create team" });
  }
});

// GET /api/teams/:id → team with its members (user name, email, role).
router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    const team = await prisma.team.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true } },
          },
        },
      },
    });

    if (!team) {
      return res.status(404).json({ error: "Team not found" });
    }
    if (!(await canAccessTeam(req.user, team.id))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }
    res.json(team);
  } catch (err) {
    console.error("get team error:", err);
    res.status(500).json({ error: "Failed to fetch team" });
  }
});

// POST /api/teams/:id/members → add a user to the team.
router.post("/:id/members", async (req, res) => {
  try {
    const teamId = Number(req.params.id);
    const { userId, roleInTeam } = req.body;

    if (!userId) {
      return res.status(400).json({ error: "userId is required" });
    }
    if (!(await canSuperviseTeam(req.user, teamId))) {
      return res.status(403).json({ error: "Only a supervisor of this team can add members" });
    }
    const finalRole = roleInTeam === "SUPERVISOR" ? "SUPERVISOR" : "MEMBER";

    const member = await prisma.teamMember.create({
      data: { teamId, userId: Number(userId), roleInTeam: finalRole },
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    res.status(201).json(member);
  } catch (err) {
    // P2002 = unique constraint (already a member); P2003 = bad team/user id.
    if (err.code === "P2002") {
      return res.status(409).json({ error: "User is already a member of this team" });
    }
    if (err.code === "P2003") {
      return res.status(404).json({ error: "Team or user not found" });
    }
    console.error("add member error:", err);
    res.status(500).json({ error: "Failed to add member" });
  }
});

module.exports = router;
