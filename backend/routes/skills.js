const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { getTaskWithTeam, canSuperviseTeam, accessibleTeamIds } = require("../services/access");
const { rankCandidates, explainChoice, MIN_LEVEL, MAX_LEVEL } = require("../services/autoAssign");
const { appendAudit } = require("../services/audit");
const { notify } = require("../services/notifications");
const { cleanText, MAX_LENGTH } = require("../services/inputRules");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers
router.use(requireAuth);

// GET /api/skills -> list all skills, each with the people who have it.
// Only people who share a team with the caller are listed (ADMIN sees everyone).
router.get("/", async (req, res) => {
  try {
    const teamIds = await accessibleTeamIds(req.user);
    const visibleUsers = teamIds ? { user: { teamMemberships: { some: { teamId: { in: teamIds } } } } } : undefined;
    const skills = await prisma.skill.findMany({
      include: {
        users: {
          where: visibleUsers,
          include: { user: { select: { id: true, name: true, role: true } } },
        },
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
    const name = cleanText(req.body.name, { field: "name", max: MAX_LENGTH.name, required: true });
    if (name.error) return res.status(400).json({ error: name.error });
    const skill = await prisma.skill.upsert({
      where: { name: name.value },
      update: {},
      create: { name: name.value },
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
    const { level = 3, userId } = req.body;
    const checkedName = cleanText(req.body.skillName, { field: "skillName", max: MAX_LENGTH.name, required: true });
    if (checkedName.error) return res.status(400).json({ error: checkedName.error });
    const skillName = checkedName.value;
    // Auto-assign scales levels to 0..1, so they must stay inside 1..5.
    if (!Number.isInteger(Number(level)) || Number(level) < MIN_LEVEL || Number(level) > MAX_LEVEL) {
      return res.status(400).json({ error: `level must be a whole number from ${MIN_LEVEL} to ${MAX_LEVEL}` });
    }
    let targetUserId = req.user.id;
    if (userId && Number(userId) !== req.user.id) {
      // Editing someone else's skills: only ADMIN, or a supervisor of a team that person is in.
      const sharedTeam = await prisma.teamMember.findFirst({
        where: {
          userId: Number(userId),
          team: { members: { some: { userId: req.user.id, roleInTeam: "SUPERVISOR" } } },
        },
      });
      if (req.user.role !== "ADMIN" && !sharedTeam) {
        return res.status(403).json({ error: "Forbidden: not your team" });
      }
      targetUserId = Number(userId);
    }

    const skill = await prisma.skill.upsert({
      where: { name: skillName },
      update: {},
      create: { name: skillName },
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
router.post("/task/:taskId", async (req, res) => {
  try {
    const taskId = Number(req.params.taskId);
    const { skillNames = [] } = req.body;
    if (!Array.isArray(skillNames) || skillNames.length > 20) {
      return res.status(400).json({ error: "skillNames must be a list of at most 20 names" });
    }
    if (skillNames.some((n) => typeof n !== "string" || n.trim().length > MAX_LENGTH.name)) {
      return res.status(400).json({ error: `Each skill name must be text of at most ${MAX_LENGTH.name} characters` });
    }

    const owned = await getTaskWithTeam(taskId);
    if (!owned) return res.status(404).json({ error: "Task not found" });
    if (!(await canSuperviseTeam(req.user, owned.project.teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }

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
router.post("/auto-assign/:taskId", async (req, res) => {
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
    if (!(await canSuperviseTeam(req.user, task.project.teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }

    const members = task.project.team.members.map((m) => m.user);
    if (members.length === 0) {
      return res.status(400).json({ error: "No team members available to assign" });
    }

    // Normalised weighted sum of skill match and workload; see services/autoAssign.js.
    const ranking = rankCandidates({
      requiredSkillIds: task.requiredSkills.map((rs) => rs.skillId),
      candidates: members.map((u) => ({
        id: u.id,
        name: u.name,
        skills: u.skills.map((us) => ({ skillId: us.skillId, level: us.level })),
        openTasks: u.assignedTasks.length,
      })),
    });
    const best = ranking[0];
    const bestUser = members.find((u) => u.id === best.id);

    const updated = await prisma.task.update({
      where: { id: taskId },
      // Restart the assignment clock only when the assignee changes (used by IDLE_MEMBER).
      data: task.assignedToId === bestUser.id ? { assignedToId: bestUser.id } : { assignedToId: bestUser.id, assignedAt: new Date() },
      include: { assignedTo: { select: { id: true, name: true, email: true } } },
    });

    if (task.assignedToId !== bestUser.id) {
      await appendAudit({
        actorId: req.user.id,
        action: "task.reassigned",
        entity: "Task",
        entityId: taskId,
        payload: { from: task.assignedToId, to: bestUser.id, auto: true, skillMatch: best.skillMatch, load: best.load, score: best.score },
      });
      await notify({
        userIds: [bestUser.id],
        actorId: req.user.id,
        type: "TASK_ASSIGNED",
        message: `You were assigned "${updated.title}"`,
        taskId: updated.id,
        projectId: updated.projectId,
      });
    }

    res.json({
      task: updated,
      matchedUser: { id: bestUser.id, name: bestUser.name },
      score: best.score,
      reason: explainChoice(best),
      ranking, // every member's skill match, load and score, best first
    });
  } catch (err) {
    console.error("auto-assign error:", err);
    res.status(500).json({ error: "Failed to auto-assign task" });
  }
});

module.exports = router;
