// Evidence upload + review routes. Uploads to Cloudinary (with SHA-256 duplicate detection).
const express = require("express");
const { addIdChecks, isValidId } = require("../middleware/validateIds");
const { rateLimit } = require("../middleware/rateLimit");
const multer = require("multer");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const { v2: cloudinary } = require("cloudinary");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const {
  getTaskWithTeam,
  canAccessTeam,
  canSuperviseTeam,
  accessibleTeamIds,
} = require("../services/access");
const { emitActivity } = require("../services/activityFeed");
const { notify, reviewerIds } = require("../services/notifications");
const {
  autoResolveOnUpload,
  checkDuplicateUpload,
  checkNoEvidence,
  checkUnsupportedHours,
  verifyEvidenceFile,
} = require("../services/anomalyService");
const { cleanCommitLink } = require("../services/evidenceRules");
const { detectFileType, canShowInline, ACCEPTED_DESCRIPTION } = require("../services/fileType");
const { cleanExplanation, LENGTH_RULE } = require("../services/reviewText");
const { enqueue } = require("../services/jobQueue");
const { appendAudit } = require("../services/audit");
const { runAutomation } = require("../services/automation");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers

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

// Each upload is held in memory (up to 20 MB), so cap how often one IP can send them.
const uploadLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, byEmail: false });

// POST /api/evidence -> add evidence to a task (assignee only).
// fileType COMMIT_LINK: send { taskId, fileType, url }. Every other type: send a file.
router.post("/", uploadLimiter, upload.single("file"), async (req, res) => {
  try {
    const { taskId, fileType, url } = req.body;

    if (!taskId) return res.status(400).json({ error: "taskId is required" });
    if (!isValidId(taskId)) return res.status(400).json({ error: "taskId must be a positive whole number" });

    const finalType = VALID_TYPES.includes(fileType) ? fileType : "SCREENSHOT";
    const isLink = finalType === "COMMIT_LINK";
    const commitLink = isLink ? cleanCommitLink(url) : null;
    if (isLink && !commitLink) {
      return res.status(400).json({ error: "Enter an https link to a commit or pull request" });
    }
    if (!isLink && !req.file) return res.status(400).json({ error: "file is required" });
    // The file's own bytes decide its type, never the name or type the browser sent.
    const detectedType = isLink ? null : detectFileType(req.file.buffer, req.file.originalname);
    if (!isLink && !detectedType) {
      return res.status(400).json({ error: `This file type is not accepted. Upload ${ACCEPTED_DESCRIPTION}.` });
    }

    const task = await getTaskWithTeam(Number(taskId));
    if (!task) return res.status(404).json({ error: "Task not found" });

    if (task.assignedToId !== req.user.id) {
      return res.status(403).json({ error: "Only the task assignee can upload evidence" });
    }

    // A link is hashed like a file, so reusing it on another task is also caught.
    const content = isLink ? commitLink.toLowerCase() : req.file.buffer;
    const fileHash = crypto.createHash("sha256").update(content).digest("hex");
    let storedPath;

    if (isLink) {
      storedPath = commitLink;
    } else if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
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
    await checkUnsupportedHours(Number(taskId));
    await checkDuplicateUpload(Number(taskId), fileHash);

    // Slower checks (perceptual hash, EXIF) run in the background after we reply.
    if (!isLink) {
      const { buffer } = req.file;
      enqueue("verify-evidence", () => verifyEvidenceFile(evidence.id, buffer, detectedType));
    }
    await appendAudit({
      actorId: req.user.id,
      action: "evidence.uploaded",
      entity: "EvidenceFile",
      entityId: evidence.id,
      payload: { taskId: Number(taskId), fileHash, fileType: finalType },
    });

    const activity = await prisma.activityLog.create({
      data: {
        taskId: Number(taskId),
        projectId: task.projectId,
        title: task.title,
        action: "uploaded evidence",
        actorName: evidence.uploadedBy.name,
      },
    });

    await emitActivity(req.app.get("io"), activity);
    await notify({
      userIds: await reviewerIds(task.project.teamId, req.user.id),
      actorId: req.user.id,
      type: "EVIDENCE_UPLOADED",
      message: `${activity.actorName} added evidence to "${task.title}" for review`,
      taskId: task.id,
      projectId: task.projectId,
    });

    res.status(201).json(evidence);
  } catch (err) {
    console.error("upload evidence error:", err);
    res.status(500).json({ error: "Failed to upload evidence" });
  }
});

// GET /api/evidence?taskId=... -> evidence for a task (newest first).
router.get("/", async (req, res) => {
  try {
    if (req.query.taskId && !isValidId(req.query.taskId)) {
      return res.status(400).json({ error: "taskId must be a positive whole number" });
    }
    const taskId = req.query.taskId ? Number(req.query.taskId) : undefined;
    // One task: the user must belong to its team. No task: only evidence of the user's teams.
    const where = {};
    if (taskId) {
      const task = await getTaskWithTeam(taskId);
      if (!task) return res.status(404).json({ error: "Task not found" });
      if (!(await canAccessTeam(req.user, task.project.teamId))) {
        return res.status(403).json({ error: "Forbidden: not your team" });
      }
      where.taskId = taskId;
    } else {
      const teamIds = await accessibleTeamIds(req.user);
      if (teamIds) where.task = { project: { teamId: { in: teamIds } } };
    }

    const files = await prisma.evidenceFile.findMany({
      where,
      include: { uploadedBy: { select: { id: true, name: true } } },
      orderBy: { uploadedAt: "desc" },
    });
    res.json(files);
  } catch (err) {
    console.error("list evidence error:", err);
    res.status(500).json({ error: "Failed to fetch evidence" });
  }
});

// Load evidence + its team, or send the error response and return null.
async function loadEvidenceForUser(req, res, { requireSupervisor }) {
  const evidence = await prisma.evidenceFile.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      task: { select: { title: true, projectId: true, project: { select: { teamId: true } } } },
    },
  });
  if (!evidence) {
    res.status(404).json({ error: "Evidence not found" });
    return null;
  }
  const teamId = evidence.task.project.teamId;
  const allowed = requireSupervisor
    ? await canSuperviseTeam(req.user, teamId)
    : await canAccessTeam(req.user, teamId);
  if (!allowed) {
    res.status(403).json({ error: "Forbidden: not your team" });
    return null;
  }
  return evidence;
}

// Approve or reject evidence. Only a supervisor of the task's team may review,
// and nobody may review evidence they uploaded themselves.
// Rejecting needs { reason }, so the member knows what to fix before uploading again.
async function reviewEvidence(req, res, newStatus) {
  try {
    const evidence = await loadEvidenceForUser(req, res, { requireSupervisor: true });
    if (!evidence) return;
    if (evidence.uploadedById === req.user.id) {
      return res.status(403).json({ error: "You cannot review your own evidence" });
    }
    const rejectionReason = newStatus === "REJECTED" ? cleanExplanation(req.body?.reason) : null;
    if (newStatus === "REJECTED" && !rejectionReason) {
      return res.status(400).json({ error: `Give a reason for the rejection (${LENGTH_RULE})` });
    }
    const updated = await prisma.evidenceFile.update({
      where: { id: evidence.id },
      data: { status: newStatus, rejectionReason },
    });
    await appendAudit({
      actorId: req.user.id,
      action: `evidence.${newStatus.toLowerCase()}`,
      entity: "EvidenceFile",
      entityId: evidence.id,
      payload: {
        taskId: evidence.taskId,
        previousStatus: evidence.status,
        ...(rejectionReason && { rejectionReason }),
      },
    });
    await notify({
      userIds: [evidence.uploadedById],
      actorId: req.user.id,
      type: `EVIDENCE_${newStatus}`,
      message:
        newStatus === "REJECTED"
          ? `Your evidence for "${evidence.task.title}" was rejected: ${rejectionReason}`
          : `Your evidence for "${evidence.task.title}" was approved`,
      taskId: evidence.taskId,
      projectId: evidence.task.projectId,
    });
    // Rejecting the last valid file leaves a DONE task without evidence, so check again.
    if (newStatus === "REJECTED") await checkNoEvidence(evidence.taskId);
    else await autoResolveOnUpload(evidence.taskId);
    await checkUnsupportedHours(evidence.taskId);

    // Automation: approved evidence on a task In Review closes it; rejected sends it back.
    const reviewer = await prisma.user.findUnique({ where: { id: req.user.id }, select: { name: true } });
    await runAutomation({
      event: newStatus === "APPROVED" ? "EVIDENCE_APPROVED" : "EVIDENCE_REJECTED",
      taskId: evidence.taskId,
      actorName: reviewer?.name || "a supervisor",
      io: req.app.get("io"),
    });
    res.json(updated);
  } catch (err) {
    console.error("review evidence error:", err);
    res.status(500).json({ error: "Failed to update evidence" });
  }
}

// PATCH /api/evidence/:id/approve -> supervisor marks evidence APPROVED.
router.patch("/:id/approve", (req, res) =>
  reviewEvidence(req, res, "APPROVED")
);

// PATCH /api/evidence/:id/reject { reason } -> supervisor marks evidence REJECTED.
router.patch("/:id/reject", (req, res) =>
  reviewEvidence(req, res, "REJECTED")
);

// GET /api/evidence/:id/file -> redirect to Cloudinary URL or stream from local disk.
router.get("/:id/file", async (req, res) => {
  try {
    const evidence = await loadEvidenceForUser(req, res, { requireSupervisor: false });
    if (!evidence) return;

    if (evidence.filePath.startsWith("http://") || evidence.filePath.startsWith("https://")) {
      return res.redirect(evidence.filePath);
    }

    // basename() keeps the lookup inside the uploads folder.
    const absolutePath = path.join(UPLOAD_DIR, path.basename(evidence.filePath));
    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ error: "File missing on server" });
    }
    // Serve the type found in the file's bytes, not the one its name suggests, and let the
    // browser show only images, PDFs and videos. Anything else (including files uploaded
    // before this check existed, such as .html) is sent as a download, so it cannot run.
    const buffer = fs.readFileSync(absolutePath);
    const fileType = detectFileType(buffer, evidence.filePath);
    const showInline = canShowInline(fileType);
    res.set({
      "Content-Type": showInline ? fileType : "application/octet-stream",
      "Content-Disposition": showInline ? "inline" : `attachment; filename="${path.basename(evidence.filePath)}"`,
      "X-Content-Type-Options": "nosniff",
    });
    res.send(buffer);
  } catch (err) {
    console.error("send evidence file error:", err);
    res.status(500).json({ error: "Failed to load file" });
  }
});

module.exports = router;
