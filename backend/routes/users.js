// User lookup routes (used by the "Add Member" picker).
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// GET /api/users?search=... → users whose name or email contains the query.
router.get("/", requireAuth, async (req, res) => {
  try {
    const search = (req.query.search || "").trim();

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
