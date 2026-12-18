// User lookup routes (used by the "Add Member" picker).
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { rateLimit } = require("../middleware/rateLimit");
const { supervisedTeamIds } = require("../services/access");

const router = express.Router();

// Searching is only needed to add someone to a team, so it is capped tighter than the API.
const searchLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 120, byEmail: false });

// GET /api/users?search=... → users whose name or email contains the query.
// Only for people who can add members (a team supervisor, or ADMIN): emails are personal.
router.get("/", requireAuth, searchLimiter, async (req, res) => {
  try {
    if (req.user.role !== "ADMIN" && (await supervisedTeamIds(req.user.id)).length === 0) {
      return res.status(403).json({ error: "Only a team supervisor can search for users" });
    }
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";

    // Require a real search term so the endpoint cannot be used to dump every account.
    if (search.length < 2) return res.json([]);

    const users = await prisma.user.findMany({
      where: search
        ? {
            OR: [
              // "insensitive": on Postgres, "ali" must also find "Ali".
              { name: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
            ],
          }
        : undefined,
      select: { id: true, name: true, email: true, role: true },
      take: 10,
      orderBy: { name: "asc" },
    });

    res.json(users);
  } catch (err) {
    console.error("list users error:", err);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// PATCH /api/users/me → set your GitHub username (used to check who authored a PR).
router.patch("/me", requireAuth, async (req, res) => {
  try {
    const login = String(req.body.githubLogin || "").trim();
    if (login && !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(login)) {
      return res.status(400).json({ error: "That is not a valid GitHub username" });
    }
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { githubLogin: login || null },
      select: { id: true, name: true, email: true, role: true, githubLogin: true },
    });
    res.json(user);
  } catch (err) {
    if (err.code === "P2002") {
      return res.status(409).json({ error: "That GitHub username is already linked to another account" });
    }
    console.error("update me error:", err);
    res.status(500).json({ error: "Failed to update profile" });
  }
});

module.exports = router;
