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
              { name: { contains: search } },
              { email: { contains: search } },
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

module.exports = router;
