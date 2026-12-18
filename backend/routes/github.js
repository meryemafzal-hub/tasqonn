// GitHub webhook receiver. GitHub calls POST /api/github/webhook/:projectId whenever a
// pull request or a CI check changes. There is no login token here; instead every request
// must carry a valid HMAC signature made with the project's webhook secret.
const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const prisma = require("../prisma/client");
const {
  verifySignature,
  parsePullRequest,
  parseCheckSuite,
  verifyTaskGithub,
  reviewMoveFor,
} = require("../services/githubVerification");
const { moveTaskBySystem } = require("../services/taskStatus");
const { notify } = require("../services/notifications");
const { notifyReviewersOnReview } = require("../services/automation");
const { checkUnsupportedHours } = require("../services/anomalyService");
const { enqueue } = require("../services/jobQueue");
const { appendAudit } = require("../services/audit");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers

// An open pull request for a task means the work is ready to be looked at: move the card to
// In Review (never to DONE, see reviewMoveFor) and tell the assignee.
async function moveToReviewIfReady({ payload, taskId, newlyLinked, prNumber, io }) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task || !reviewMoveFor(payload, task.status, newlyLinked)) return;

  const moved = await moveTaskBySystem({
    taskId,
    toStatus: "IN_REVIEW",
    source: "GITHUB",
    actorName: "GitHub",
    reason: `pull request #${prNumber} opened`,
    io,
  });
  if (moved) {
    await notify({
      userIds: [task.assignedToId],
      type: "TASK_MOVED",
      message: `"${task.title}" moved to In Review because pull request #${prNumber} is open`,
      taskId,
      projectId: task.projectId,
    });
    await notifyReviewersOnReview({ task: moved });
  }
}

router.post("/webhook/:projectId", async (req, res) => {
  try {
    const projectId = Number(req.params.projectId);
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    // Same answer for "no such project" and "not configured" so nothing is revealed.
    if (!project || !project.githubWebhookSecret) {
      return res.status(404).json({ error: "Webhook not configured" });
    }

    if (!verifySignature(req.rawBody, req.get("x-hub-signature-256"), project.githubWebhookSecret)) {
      return res.status(401).json({ error: "Invalid signature" });
    }

    const event = req.get("x-github-event");
    const deliveryId = req.get("x-github-delivery") || null;
    const payload = req.body;

    // Ignore deliveries that come from some other repository.
    const repoName = payload.repository && payload.repository.full_name;
    if (project.githubRepo && repoName && repoName.toLowerCase() !== project.githubRepo.toLowerCase()) {
      return res.status(202).json({ ignored: "different repository" });
    }

    const touchedTaskIds = new Set();

    if (event === "pull_request") {
      const pr = parsePullRequest(payload);
      if (!pr) return res.status(400).json({ error: "Malformed pull_request payload" });

      const existing = await prisma.githubPullRequest.findUnique({
        where: { projectId_prNumber: { projectId, prNumber: pr.prNumber } },
      });
      if (existing && deliveryId && existing.lastDeliveryId === deliveryId) {
        return res.status(202).json({ ignored: "duplicate delivery" });
      }

      // Only link to a task that really belongs to this project.
      let taskId = pr.taskId;
      if (taskId) {
        const task = await prisma.task.findFirst({ where: { id: taskId, projectId } });
        if (!task) taskId = null;
      }
      taskId = taskId || (existing && existing.taskId) || null;

      // New commits were pushed, so the old CI result no longer applies.
      const ciState = existing && existing.headSha === pr.headSha ? existing.ciState : null;

      const data = {
        taskId,
        authorLogin: pr.authorLogin,
        title: pr.title,
        merged: pr.merged,
        additions: pr.additions,
        deletions: pr.deletions,
        headSha: pr.headSha,
        ciState,
        lastDeliveryId: deliveryId,
      };
      await prisma.githubPullRequest.upsert({
        where: { projectId_prNumber: { projectId, prNumber: pr.prNumber } },
        update: data,
        create: { projectId, prNumber: pr.prNumber, ...data },
      });
      if (taskId) {
        touchedTaskIds.add(taskId);
        await moveToReviewIfReady({
          payload,
          taskId,
          newlyLinked: !existing || existing.taskId !== taskId,
          prNumber: pr.prNumber,
          io: req.app.get("io"),
        });
      }
    } else if (event === "check_suite") {
      const suite = parseCheckSuite(payload);
      if (!suite) return res.status(400).json({ error: "Malformed check_suite payload" });

      const matching = await prisma.githubPullRequest.findMany({
        where: {
          projectId,
          OR: [{ prNumber: { in: suite.prNumbers } }, { headSha: suite.headSha }],
        },
      });
      for (const pr of matching) {
        await prisma.githubPullRequest.update({
          where: { id: pr.id },
          data: { ciState: suite.ciState, lastDeliveryId: deliveryId },
        });
        if (pr.taskId) touchedTaskIds.add(pr.taskId);
      }
    } else {
      return res.status(202).json({ ignored: `event "${event}" is not used` });
    }

    await appendAudit({
      action: "github.event",
      entity: "Project",
      entityId: projectId,
      payload: { event, deliveryId },
    });

    // Re-check the affected tasks in the background.
    touchedTaskIds.forEach((id) => {
      enqueue("verify-github", () => verifyTaskGithub(id));
      enqueue("check-hours", () => checkUnsupportedHours(id));
    });

    res.status(202).json({ received: true });
  } catch (err) {
    console.error("github webhook error:", err);
    res.status(500).json({ error: "Webhook processing failed" });
  }
});

module.exports = router;
