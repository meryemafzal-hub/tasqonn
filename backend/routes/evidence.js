// Evidence upload + review routes. Uploads to Cloudinary (with SHA-256 duplicate detection).
const express = require("express");
const multer = require("multer");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const { v2: cloudinary } = require("cloudinary");
const prisma = require("../prisma/client");
const { requireAuth, requireRole } = require("../middleware/auth");
const { getTaskWithTeam } = require("../services/access");
const { autoResolveOnUpload, checkDuplicateUpload } = require("../services/anomalyService");

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, "..", "uploads");
const VALID_TYPES = ["SCREENSHOT", "DOCUMENT", "COMMIT_LINK", "VIDEO"];

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

function uploadToCloudinary(buffer, originalname) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "tasqon-evidence", resource_type: "auto", public_id: `${Date.now()}-${path.parse(originalname).name.replace(/[^a-zA-Z0-9._-]/g, "_")}` },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });
}

router.use(requireAuth);

// POST /api/evidence -> upload a file as evidence (assignee only).
router.post("/", upload.single("file"), async (req, res) => {
  try {
    const { taskId, fileType } = req.body;

    if (!taskId) return res.status(400).json({ error: "taskId is required" });
    if (!req.file) return res.status(400).json({ error: "file is required" });

    const finalType = VALID_TYPES.includes(fileType) ? fileType : "SCREENSHOT";
    const task = await getTaskWithTeam(Number(taskId));
    if (!task) return res.status(404).json({ error: "Task not found" });

    if (task.assignedToId !== req.user.id) {
      return res.status(403).json({ error: "Only the task assignee can upload evidence" });
    }

    const fileHash = crypto.createHash("sha256").update(req.file.buffer).digest("hex");
    let storedPath;

    if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
      const result = await uploadToCloudinary(req.file.buffer, req.file.originalname);
      storedPath = result.secure_url;
    } else {
      if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      const filename = `${Date.now()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, filename), req.file.buffer);
      storedPath = filename;
    }

    const evidence = await prisma.evidenceFile.create({
      data: {
        taskId: Number(taskId),
        uploadedById: req.user.id,
        filePath: storedPath,
        fileHash,
        fileType: finalType,
        status: "PENDING",
      },
      include: { uploadedBy: { select: { id: true, name: true } } },
    });

    await autoResolveOnUpload(Number(taskId));
    await checkDuplicateUpload(Number(taskId), fileHash);

    const activity = await prisma.activityLog.create({
      data: {
        taskId: Number(taskId),
        projectId: task.projectId,
        title: task.title,
        action: "uploaded evidence",
        actorName: evidence.uploadedBy.name,
      },
    });

    const io = req.app.get("io");
    if (io) io.emit("activity:new", activity);

    res.status(201).json(evidence);
  } catch (err) {
    console.error("upload evidence error:", err);
    res.status(500).json({ error: "Failed to upload evidence" });
  }
});

// GET /api/evidence?taskId=... -> evidence for a task (newest first).
router.get("/", async (req, res) => {
  try {
    const taskId = req.query.taskId ? Number(req.query.taskId) : undefined;
    const files = await prisma.evidenceFile.findMany({
      where: taskId ? { taskId } : undefined,
      include: { uploadedBy: { select: { id: true, name: true } } },
      orderBy: { uploadedAt: "desc" },
    });
    res.json(files);
  } catch (err) {
    console.error("list evidence error:", err);
    res.status(500).json({ error: "Failed to fetch evidence" });
  }
});

// PATCH /api/evidence/:id/approve -> supervisor marks evidence APPROVED.
router.patch("/:id/approve", requireRole("SUPERVISOR", "ADMIN"), async (req, res) => {
  try {
    const updated = await prisma.evidenceFile.update({
      where: { id: Number(req.params.id) },
      data: { status: "APPROVED" },
    });
    res.json(updated);
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Evidence not found" });
    console.error("approve evidence error:", err);
    res.status(500).json({ error: "Failed to approve evidence" });
  }
});

// PATCH /api/evidence/:id/reject -> supervisor marks evidence REJECTED.
router.patch("/:id/reject", requireRole("SUPERVISOR", "ADMIN"), async (req, res) => {
  try {
    const updated = await prisma.evidenceFile.update({
      where: { id: Number(req.params.id) },
      data: { status: "REJECTED" },
    });
    res.json(updated);
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ error: "Evidence not found" });
    console.error("reject evidence error:", err);
    res.status(500).json({ error: "Failed to reject evidence" });
  }
});

// GET /api/evidence/:id/file -> redirect to Cloudinary URL or stream from local disk.
router.get("/:id/file", async (req, res) => {
  try {
    const evidence = await prisma.evidenceFile.findUnique({
      where: { id: Number(req.params.id) },
    });
    if (!evidence) return res.status(404).json({ error: "Evidence not found" });

    if (evidence.filePath.startsWith("http://") || evidence.filePath.startsWith("https://")) {
      return res.redirect(evidence.filePath);
    }

    const absolutePath = path.join(UPLOAD_DIR, evidence.filePath);
    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ error: "File missing on server" });
    }
    res.sendFile(absolutePath);
  } catch (err) {
    console.error("send evidence file error:", err);
    res.status(500).json({ error: "Failed to load file" });
  }
});

module.exports = router;
