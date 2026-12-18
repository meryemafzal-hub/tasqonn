// Notification routes. Every query is limited to the logged-in user's own notifications.
const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers
router.use(requireAuth);

// GET /api/notifications → my latest 20, plus how many are unread in total.
router.get("/", async (req, res) => {
  try {
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: req.user.id },
        orderBy: { id: "desc" },
        take: 20,
      }),
      prisma.notification.count({ where: { userId: req.user.id, readAt: null } }),
    ]);
    res.json({ items, unreadCount });
  } catch (err) {
    console.error("list notifications error:", err);
    res.status(500).json({ error: "Failed to load notifications" });
  }
});

// PATCH /api/notifications/read-all → mark all of mine as read.
router.patch("/read-all", async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ ok: true });
  } catch (err) {
    console.error("read all notifications error:", err);
    res.status(500).json({ error: "Failed to update notifications" });
  }
});

// PATCH /api/notifications/:id/read → mark one of mine as read.
router.patch("/:id/read", async (req, res) => {
  try {
    const { count } = await prisma.notification.updateMany({
      where: { id: Number(req.params.id), userId: req.user.id },
      data: { readAt: new Date() },
    });
    if (count === 0) return res.status(404).json({ error: "Notification not found" });
    res.json({ ok: true });
  } catch (err) {
    console.error("read notification error:", err);
    res.status(500).json({ error: "Failed to update notification" });
  }
});

module.exports = router;
