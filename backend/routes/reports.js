const express = require("express");
const { addIdChecks } = require("../middleware/validateIds");
const PDFDocument = require("pdfkit");
const { stringify } = require("csv-stringify/sync");
const prisma = require("../prisma/client");
const { requireAuth } = require("../middleware/auth");
const { canAccessTeam } = require("../services/access");
const { isCountedEvidence } = require("../services/evidenceRules");
const { csvSafe } = require("../services/inputRules");

const router = express.Router();
addIdChecks(router); // ":id"-style parameters must be whole numbers
router.use(requireAuth);

async function loadProjectReportData(projectId) {
  return prisma.project.findUnique({
    where: { id: projectId },
    include: {
      team: true,
      tasks: {
        include: {
          assignedTo: { select: { name: true } },
          timeLogs: true,
          evidence: true,
          anomalies: true,
        },
        orderBy: { id: "asc" },
      },
    },
  });
}

// GET /api/reports/project/:projectId/csv -> download project tasks & hours as CSV
router.get("/project/:projectId/csv", async (req, res) => {
  try {
    const project = await loadProjectReportData(Number(req.params.projectId));
    if (!project) return res.status(404).json({ error: "Project not found" });
    if (!(await canAccessTeam(req.user, project.teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }

    const rows = project.tasks.map((t) => {
      const hours = t.timeLogs.reduce((s, l) => s + l.hours, 0);
      const openAnomalies = t.anomalies.filter((a) => !a.resolved).map((a) => a.type).join(", ");
      return {
        TaskID: t.id,
        Title: t.title,
        Status: t.status,
        Priority: t.priority,
        Assignee: t.assignedTo?.name || "Unassigned",
        HoursLogged: hours,
        EvidenceCount: t.evidence.filter(isCountedEvidence).length,
        OpenAnomalies: openAnomalies || "None",
      };
    });

    // csvSafe: a name or title starting with "=" must not run as a spreadsheet formula.
    const safeRows = rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, csvSafe(v)])));
    const csv = stringify(safeRows, { header: true });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="project-${project.id}-report.csv"`);
    res.send(csv);
  } catch (err) {
    console.error("csv report error:", err);
    res.status(500).json({ error: "Failed to generate CSV report" });
  }
});

// GET /api/reports/project/:projectId/pdf -> download project summary as PDF
router.get("/project/:projectId/pdf", async (req, res) => {
  try {
    const project = await loadProjectReportData(Number(req.params.projectId));
    if (!project) return res.status(404).json({ error: "Project not found" });
    if (!(await canAccessTeam(req.user, project.teamId))) {
      return res.status(403).json({ error: "Forbidden: not your team" });
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="project-${project.id}-report.pdf"`);

    const doc = new PDFDocument({ margin: 40 });
    doc.pipe(res);

    doc.fontSize(20).text(`TasqOn Project Report: ${project.name}`);
    doc.fontSize(11).fillColor("#555").text(`Team: ${project.team.name} | Generated: ${new Date().toISOString().slice(0, 10)}`);
    doc.moveDown();

    const totalHours = project.tasks.reduce(
      (sum, t) => sum + t.timeLogs.reduce((s, l) => s + l.hours, 0),
      0
    );
    const doneCount = project.tasks.filter((t) => t.status === "DONE").length;
    const openAnomalies = project.tasks.reduce(
      (sum, t) => sum + t.anomalies.filter((a) => !a.resolved).length,
      0
    );

    doc.fillColor("#000").fontSize(12).text(`Total Tasks: ${project.tasks.length}   |   Done: ${doneCount}   |   Hours Logged: ${totalHours.toFixed(1)}h   |   Open Anomalies: ${openAnomalies}`);
    doc.moveDown();

    doc.fontSize(14).text("Task Breakdown");
    doc.moveDown(0.5);

    for (const t of project.tasks) {
      const hours = t.timeLogs.reduce((s, l) => s + l.hours, 0);
      const assignee = t.assignedTo?.name || "Unassigned";
      doc.fontSize(10).text(
        `#${t.id} [${t.status}] ${t.title} — ${assignee} (${hours.toFixed(1)}h, Evidence: ${t.evidence.filter(isCountedEvidence).length})`
      );
    }

    doc.end();
  } catch (err) {
    console.error("pdf report error:", err);
    res.status(500).json({ error: "Failed to generate PDF report" });
  }
});

module.exports = router;
