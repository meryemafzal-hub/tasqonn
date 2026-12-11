// Audit log routes (ADMIN only): read the log and check that the hash chain is intact.
const express = require("express");
const prisma = require("../prisma/client");
const { requireAuth, requireRole } = require("../middleware/auth");
const { verifyAuditChain } = require("../services/audit");

const router = express.Router();
router.use(requireAuth, requireRole("ADMIN"));

// GET /api/audit?limit=100 → newest entries first.
router.get("/", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const entries = await prisma.auditLog.findMany({ orderBy: { id: "desc" }, take: limit });
    res.json(entries);
  } catch (err) {
    console.error("list audit error:", err);
    res.status(500).json({ error: "Failed to load audit log" });
  }
});

// GET /api/audit/verify → { valid: true, checked: N } or the first broken row.
router.get("/verify", async (req, res) => {
  try {
    res.json(await verifyAuditChain());
  } catch (err) {
    console.error("verify audit error:", err);
    res.status(500).json({ error: "Failed to verify audit log" });
  }
});

module.exports = router;
