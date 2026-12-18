const cron = require("node-cron");
const prisma = require("../prisma/client");
const { checkIdleMembers } = require("./anomalyService");
const { notifyDueSoon } = require("./notifications");
const { captureAllProjectSnapshots } = require("./taskStatus");

async function captureWorkloadSnapshots() {
  const users = await prisma.user.findMany({ select: { id: true } });

  for (const u of users) {
    const [openTasks, logs] = await Promise.all([
      prisma.task.count({
        where: { assignedToId: u.id, status: { in: ["TODO", "IN_PROGRESS", "IN_REVIEW"] } },
      }),
      prisma.timeLog.aggregate({
        where: { userId: u.id },
        _sum: { hours: true },
      }),
    ]);

    await prisma.workloadSnapshot.create({
      data: {
        userId: u.id,
        openTasks,
        hoursLogged: logs._sum.hours || 0,
      },
    });
  }
}

function startCronJobs() {
  // Run every hour at minute 0.
  cron.schedule("0 * * * *", async () => {
    try {
      await captureWorkloadSnapshots();
      await captureAllProjectSnapshots(); // daily column counts for the cumulative flow diagram
      await checkIdleMembers();
      await notifyDueSoon();
    } catch (err) {
      console.error("cron job error:", err);
    }
  });
}

module.exports = { captureWorkloadSnapshots, startCronJobs };
