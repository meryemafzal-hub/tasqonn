const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

// GET /api/skills -> list all skills with users & tasks count
router.get("/", async (req, res) => {
  try {
    const skills = await prisma.skill.findMany({
      include: {
        users: { include: { user: { select: { id: true, name: true, role: true } } } },
      },
      orderBy: { name: "asc" },
    });
    res.json(skills);
  } catch (err) {
    console.error("list skills error:", err);
    res.status(500).json({ error: "Failed to fetch skills" });
  }
});

// POST /api/skills -> create a skill
router.post("/", async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: "name is required" });
    const skill = await prisma.skill.upsert({
      where: { name: name.trim() },
      update: {},
      create: { name: name.trim() },
    });
    res.status(201).json(skill);
  } catch (err) {
    console.error("create skill error:", err);
    res.status(500).json({ error: "Failed to create skill" });
  }
});

// POST /api/skills/user -> attach a skill to a user (defaults to current user)
router.post("/user", async (req, res) => {
  try {
    const { skillName, level = 3, userId } = req.body;
    if (!skillName || !skillName.trim()) {
      return res.status(400).json({ error: "skillName is required" });
    }
    const targetUserId = userId && ["ADMIN", "SUPERVISOR"].includes(req.user.role)
      ? Number(userId)
      : req.user.id;

    const skill = await prisma.skill.upsert({
      where: { name: skillName.trim() },
      update: {},
      create: { name: skillName.trim() },
    });

    const userSkill = await prisma.userSkill.upsert({
      where: { userId_skillId: { userId: targetUserId, skillId: skill.id } },
      update: { level: Number(level) },
      create: { userId: targetUserId, skillId: skill.id, level: Number(level) },
      include: { skill: true },
    });

    res.status(201).json(userSkill);
  } catch (err) {
    console.error("attach user skill error:", err);
    res.status(500).json({ error: "Failed to save user skill" });
  }
});

// GET /api/skills/me -> current user's skills
router.get("/me", async (req, res) => {
  try {
    const skills = await prisma.userSkill.findMany({
      where: { userId: req.user.id },
      include: { skill: true },
      orderBy: { level: "desc" },
    });
    res.json(skills);
  } catch (err) {
    console.error("get my skills error:", err);
    res.status(500).json({ error: "Failed to fetch your skills" });
  }
});

// DELETE /api/skills/user/:skillId -> remove a skill from current user
router.delete("/user/:skillId", async (req, res) => {
  try {
    await prisma.userSkill.deleteMany({
      where: { userId: req.user.id, skillId: Number(req.params.skillId) },
    });
    res.json({ deleted: true });
  } catch (err) {
    console.error("delete user skill error:", err);
    res.status(500).json({ error: "Failed to remove skill" });
  }
});

// POST /api/skills/task/:taskId -> set required skills on a task
router.post("/task/:taskId", requireRole("ADMIN", "SUPERVISOR"), async (req, res) => {
  try {
    const taskId = Number(req.params.taskId);
    const { skillNames = [] } = req.body;

    await prisma.taskSkill.deleteMany({ where: { taskId } });

    const created = [];
    for (const rawName of skillNames) {
      const name = String(rawName).trim();
      if (!name) continue;
      const skill = await prisma.skill.upsert({
        where: { name },
        update: {},
        create: { name },
      });
      const ts = await prisma.taskSkill.create({
        data: { taskId, skillId: skill.id },
        include: { skill: true },
      });
      created.push(ts);
    }

    res.json(created);
  } catch (err) {
    console.error("set task skills error:", err);
    res.status(500).json({ error: "Failed to set task skills" });
  }
});

// POST /api/skills/auto-assign/:taskId -> assign task to best-matching team member by skill & lowest workload
router.post("/auto-assign/:taskId", requireRole("ADMIN", "SUPERVISOR"), async (req, res) => {
  try {
    const taskId = Number(req.params.taskId);
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        requiredSkills: true,
        project: {
          include: {
            team: {
              include: {
                members: {
                  include: {
                    user: {
                      include: {
                        skills: true,
                        assignedTasks: {
                          where: { status: { in: ["TODO", "IN_PROGRESS", "IN_REVIEW"] } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!task) return res.status(404).json({ error: "Task not found" });

    const requiredSkillIds = new Set(task.requiredSkills.map((rs) => rs.skillId));
    const candidates = task.project.team.members.map((m) => m.user);

    if (candidates.length === 0) {
      return res.status(400).json({ error: "No team members available to assign" });
    }

    let bestUser = candidates[0];
    let bestScore = -Infinity;

    for (const user of candidates) {
      const skillScore = user.skills
        .filter((us) => requiredSkillIds.has(us.skillId))
        .reduce((sum, us) => sum + us.level * 10, 0);
      const workloadPenalty = user.assignedTasks.length * 3;
      const score = skillScore - workloadPenalty;

      if (score > bestScore) {
        bestScore = score;
        bestUser = user;
      }
    }

    const updated = await prisma.task.update({
      where: { id: taskId },
      data: { assignedToId: bestUser.id },
      include: { assignedTo: { select: { id: true, name: true, email: true } } },
    });

    res.json({ task: updated, matchedUser: { id: bestUser.id, name: bestUser.name }, score: bestScore });
  } catch (err) {
    console.error("auto-assign error:", err);
    res.status(500).json({ error: "Failed to auto-assign task" });
  }
});

module.exports = router;
