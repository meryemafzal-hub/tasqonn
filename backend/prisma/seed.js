// TasqOn demo seed — hardcoded data for the FYP defense.
// Run with: npx prisma db push --force-reset && npm run seed
const bcrypt = require("bcryptjs");
const prisma = require("./client");
const { statusAt, countByStatus } = require("../services/flow");

// Wipe existing rows so the seed is idempotent (safe to re-run without a
// destructive `db push --force-reset`). Children first to respect FKs.
async function clean() {
  await prisma.activityLog.deleteMany();
  await prisma.timeLog.deleteMany();
  await prisma.evidenceFile.deleteMany();
  await prisma.anomalyLog.deleteMany();
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.user.deleteMany();
}

async function main() {
  // This script deletes every row and creates accounts with well-known passwords
  // (admin@tasqon.com / admin123), so it must never touch a live database.
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "yes") {
    throw new Error("Refusing to seed: NODE_ENV is production. This would wipe the database and add demo logins.");
  }
  console.log("Seeding TasqOn demo data…");
  await clean();

  // Everyone shares a hashed password for simplicity in the demo.
  const adminPass = await bcrypt.hash("admin123", 10);
  const pass = await bcrypt.hash("password123", 10);

  // ---------- Users ----------
  const admin = await prisma.user.create({
    data: { name: "Admin User", email: "admin@tasqon.com", password: adminPass, role: "ADMIN" },
  });
  const sara = await prisma.user.create({
    data: { name: "Sara Khan", email: "sara@tasqon.com", password: pass, role: "SUPERVISOR" },
  });
  const ali = await prisma.user.create({
    data: { name: "Ali Raza", email: "ali@tasqon.com", password: pass, role: "SUPERVISOR" },
  });
  const hamza = await prisma.user.create({
    data: { name: "Hamza Ahmed", email: "hamza@tasqon.com", password: pass, role: "MEMBER" },
  });
  const ayesha = await prisma.user.create({
    data: { name: "Ayesha Malik", email: "ayesha@tasqon.com", password: pass, role: "MEMBER" },
  });
  const bilal = await prisma.user.create({
    data: { name: "Bilal Hussain", email: "bilal@tasqon.com", password: pass, role: "MEMBER" },
  });
  const zainab = await prisma.user.create({
    data: { name: "Zainab Fatima", email: "zainab@tasqon.com", password: pass, role: "MEMBER" },
  });

  // ---------- Teams + membership ----------
  const webTeam = await prisma.team.create({
    data: {
      name: "Web Team",
      description: "Builds the TasqOn web experience",
      members: {
        create: [
          { userId: sara.id, roleInTeam: "SUPERVISOR" },
          { userId: hamza.id, roleInTeam: "MEMBER" },
          { userId: ayesha.id, roleInTeam: "MEMBER" },
        ],
      },
    },
  });

  const mobileTeam = await prisma.team.create({
    data: {
      name: "Mobile Team",
      description: "Builds the TasqOn mobile app",
      members: {
        create: [
          { userId: ali.id, roleInTeam: "SUPERVISOR" },
          { userId: bilal.id, roleInTeam: "MEMBER" },
          { userId: zainab.id, roleInTeam: "MEMBER" },
        ],
      },
    },
  });

  // ---------- Projects ----------
  const website = await prisma.project.create({
    data: {
      name: "TasqOn Website",
      description: "Marketing site + web dashboard",
      teamId: webTeam.id,
    },
  });
  const mobileApp = await prisma.project.create({
    data: {
      name: "TasqOn Mobile App",
      description: "iOS + Android companion app",
      teamId: mobileTeam.id,
    },
  });

  // ---------- Website tasks (10, spread across statuses) ----------
  // Helper to keep task creation compact and readable.
  const day = (offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    // Midnight UTC, the same as a due date picked in the app.
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  };

  const webTasks = await Promise.all(
    [
      { title: "Design landing page", status: "DONE", priority: "HIGH", assignedToId: ayesha.id, dueDate: day(-3) },
      { title: "Build auth flow", status: "DONE", priority: "HIGH", assignedToId: hamza.id, dueDate: day(-1) },
      { title: "Kanban board drag-and-drop", status: "IN_PROGRESS", priority: "HIGH", assignedToId: hamza.id, dueDate: day(2) },
      { title: "Evidence upload UI", status: "IN_PROGRESS", priority: "MEDIUM", assignedToId: ayesha.id, dueDate: day(3) },
      { title: "Supervisor dashboard charts", status: "IN_REVIEW", priority: "MEDIUM", assignedToId: ayesha.id, dueDate: day(1) },
      { title: "Anomaly badge on cards", status: "IN_REVIEW", priority: "LOW", assignedToId: hamza.id, dueDate: day(1) },
      { title: "Responsive navbar", status: "TODO", priority: "LOW", assignedToId: hamza.id, dueDate: day(5) },
      { title: "Dark mode polish", status: "TODO", priority: "LOW", assignedToId: ayesha.id, dueDate: day(6) },
      { title: "Write API docs", status: "TODO", priority: "MEDIUM", assignedToId: null, dueDate: day(7) },
      { title: "Deploy to staging", status: "DONE", priority: "MEDIUM", assignedToId: ayesha.id, dueDate: day(-2) },
    ].map((t) => prisma.task.create({ data: { ...t, projectId: website.id } }))
  );

  // ---------- Mobile tasks (8, spread across statuses) ----------
  const mobileTasks = await Promise.all(
    [
      { title: "Set up React Native shell", status: "DONE", priority: "HIGH", assignedToId: bilal.id, dueDate: day(-4) },
      { title: "Login screen", status: "DONE", priority: "HIGH", assignedToId: zainab.id, dueDate: day(-2) },
      { title: "Task list screen", status: "IN_PROGRESS", priority: "HIGH", assignedToId: bilal.id, dueDate: day(2) },
      { title: "Push notifications", status: "IN_PROGRESS", priority: "MEDIUM", assignedToId: zainab.id, dueDate: day(4) },
      { title: "Offline caching", status: "IN_REVIEW", priority: "MEDIUM", assignedToId: bilal.id, dueDate: day(1) },
      { title: "App icon + splash", status: "TODO", priority: "LOW", assignedToId: zainab.id, dueDate: day(5) },
      { title: "Biometric unlock", status: "TODO", priority: "MEDIUM", assignedToId: bilal.id, dueDate: day(6) },
      { title: "Store listing assets", status: "TODO", priority: "LOW", assignedToId: null, dueDate: day(8) },
    ].map((t) => prisma.task.create({ data: { ...t, projectId: mobileApp.id } }))
  );

  // ---------- Status history + daily snapshots (Flow tab and cumulative flow diagram) ----------
  // Demo data: each task walks To Do -> In Progress -> In Review -> Done up to its seeded status,
  // starting 10-14 days ago, so cycle time, lead time and the flow diagram have something to show.
  const ORDER = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];
  const HOUR = 60 * 60 * 1000;
  const allTasks = [...webTasks, ...mobileTasks];
  for (const [i, task] of allTasks.entries()) {
    const createdAt = new Date(Date.now() - (14 - (i % 5)) * 24 * HOUR);
    const steps = ORDER.slice(0, ORDER.indexOf(task.status) + 1);
    let at = createdAt;
    const rows = steps.map((toStatus, s) => {
      if (s > 0) at = new Date(at.getTime() + (30 + (i % 3) * 12 + s * 6) * HOUR);
      return { taskId: task.id, fromStatus: s === 0 ? null : steps[s - 1], toStatus, changedAt: at };
    });
    await prisma.taskStatusChange.createMany({ data: rows });
    await prisma.task.update({
      where: { id: task.id },
      data: { createdAt, completedAt: task.status === "DONE" ? at : null },
    });
    task.history = rows;
  }

  // One snapshot per project per day for the last 14 days, worked out from that history.
  for (const [project, tasks] of [[website, webTasks], [mobileApp, mobileTasks]]) {
    for (let d = 13; d >= 0; d--) {
      const endOfDay = new Date(day(-d).getTime() + 24 * HOUR - 1);
      const statuses = tasks.map((t) => statusAt(t.history, endOfDay)).filter(Boolean);
      await prisma.statusSnapshot.create({
        data: { projectId: project.id, date: endOfDay.toISOString().slice(0, 10), ...countByStatus(statuses) },
      });
    }
  }

  // ---------- Time logs (make the chart interesting) ----------
  // ayesha > 45h (red), hamza ~35h (amber), bilal < 20h (green).
  const logs = [
    // Ayesha — total 48h (red)
    { taskId: webTasks[0].id, userId: ayesha.id, hours: 12, note: "Landing page design + revisions" },
    { taskId: webTasks[3].id, userId: ayesha.id, hours: 14, note: "Evidence upload UI" },
    { taskId: webTasks[4].id, userId: ayesha.id, hours: 16, note: "Recharts dashboard" },
    { taskId: webTasks[9].id, userId: ayesha.id, hours: 6, note: "Staging deploy" },
    // Hamza — total 35h (amber)
    { taskId: webTasks[1].id, userId: hamza.id, hours: 10, note: "JWT auth flow" },
    { taskId: webTasks[2].id, userId: hamza.id, hours: 18, note: "dnd-kit board" },
    { taskId: webTasks[5].id, userId: hamza.id, hours: 7, note: "Anomaly badges" },
    // Bilal — total 15h (green)
    { taskId: mobileTasks[0].id, userId: bilal.id, hours: 9, note: "RN shell" },
    { taskId: mobileTasks[2].id, userId: bilal.id, hours: 6, note: "Task list screen" },
    // Zainab — total 22h
    { taskId: mobileTasks[1].id, userId: zainab.id, hours: 12, note: "Login screen" },
    { taskId: mobileTasks[3].id, userId: zainab.id, hours: 10, note: "Push notifications" },
  ];
  await Promise.all(logs.map((l) => prisma.timeLog.create({ data: l })));

  // ---------- Evidence (dummy paths, no real files) ----------
  // One APPROVED on a DONE task, one PENDING on an in-review task.
  await prisma.evidenceFile.create({
    data: {
      taskId: webTasks[1].id, // Build auth flow (DONE)
      uploadedById: hamza.id,
      filePath: "seed-auth-flow-screenshot.png",
      fileType: "SCREENSHOT",
      status: "APPROVED",
    },
  });
  await prisma.evidenceFile.create({
    data: {
      taskId: webTasks[4].id, // Supervisor dashboard charts (IN_REVIEW)
      uploadedById: ayesha.id,
      filePath: "seed-dashboard-demo.mp4",
      fileType: "VIDEO",
      status: "PENDING",
    },
  });

  // ---------- Anomaly (unresolved NO_EVIDENCE on a DONE task w/ no evidence) ----------
  // webTasks[9] "Deploy to staging" is DONE and has no evidence.
  await prisma.anomalyLog.create({
    data: {
      taskId: webTasks[9].id,
      type: "NO_EVIDENCE",
      severity: "MEDIUM",
      message: "Task marked DONE without any evidence uploaded",
      score: 40, // same score as ruleNoEvidence
      resolved: false,
    },
  });

  // ---------- A little activity feed history ----------
  await prisma.activityLog.createMany({
    data: [
      { taskId: webTasks[1].id, projectId: website.id, title: "Build auth flow", action: "moved to DONE", actorName: hamza.name },
      { taskId: webTasks[1].id, projectId: website.id, title: "Build auth flow", action: "uploaded evidence", actorName: hamza.name },
      { taskId: webTasks[9].id, projectId: website.id, title: "Deploy to staging", action: "moved to DONE", actorName: ayesha.name },
      { taskId: webTasks[4].id, projectId: website.id, title: "Supervisor dashboard charts", action: "moved to IN_REVIEW", actorName: ayesha.name },
    ],
  });

  // ---------- Summary ----------
  const counts = {
    users: await prisma.user.count(),
    teams: await prisma.team.count(),
    projects: await prisma.project.count(),
    tasks: await prisma.task.count(),
    timeLogs: await prisma.timeLog.count(),
    evidence: await prisma.evidenceFile.count(),
    anomalies: await prisma.anomalyLog.count(),
  };

  console.log("\n✅ Seed complete:");
  console.table(counts);
  console.log("\nLogin with:");
  console.log("  ADMIN       admin@tasqon.com / admin123");
  console.log("  SUPERVISOR  sara@tasqon.com  / password123  (Web Team)");
  console.log("  SUPERVISOR  ali@tasqon.com   / password123  (Mobile Team)");
  console.log("  MEMBER      hamza@tasqon.com / password123  (Web Team)");
  console.log("  MEMBER      ayesha@tasqon.com/ password123  (Web Team)");
  console.log("  MEMBER      bilal@tasqon.com / password123  (Mobile Team)");
  console.log("  MEMBER      zainab@tasqon.com/ password123  (Mobile Team)");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
