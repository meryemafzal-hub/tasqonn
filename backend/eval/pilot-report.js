// Pilot-study report: turns real supervisor verdicts into precision numbers.
//
//   node eval/pilot-report.js
//
// Supervisors label each resolved flag TRUE_POSITIVE or FALSE_POSITIVE in the app.
// Precision of a rule = true positives / (true + false positives) among labelled flags.
// Recall cannot be measured from flags alone; use the injected-anomaly sessions in
// docs/EVALUATION_PROTOCOL.md, where the team knowingly adds fake evidence.
require("dotenv").config();
const prisma = require("../prisma/client");

async function main() {
  const flags = await prisma.anomalyLog.findMany({
    where: { resolution: { not: null } },
    select: { type: true, resolution: true, appealText: true },
  });

  const byType = {};
  for (const f of flags) {
    byType[f.type] = byType[f.type] || { TRUE_POSITIVE: 0, FALSE_POSITIVE: 0 };
    byType[f.type][f.resolution] += 1;
  }

  console.log("| Rule | True positives | False positives | Precision |");
  console.log("|---|---|---|---|");
  let tp = 0;
  let fp = 0;
  for (const [type, c] of Object.entries(byType)) {
    tp += c.TRUE_POSITIVE;
    fp += c.FALSE_POSITIVE;
    const n = c.TRUE_POSITIVE + c.FALSE_POSITIVE;
    console.log(`| ${type} | ${c.TRUE_POSITIVE} | ${c.FALSE_POSITIVE} | ${(c.TRUE_POSITIVE / n).toFixed(2)} |`);
  }
  console.log(`| ALL | ${tp} | ${fp} | ${tp + fp ? (tp / (tp + fp)).toFixed(2) : "n/a"} |`);

  // How often did the supervisor agree with a member who appealed?
  const appealed = flags.filter((f) => f.appealText);
  const accepted = appealed.filter((f) => f.resolution === "FALSE_POSITIVE").length;
  console.log(`\nAppealed flags with a verdict: ${appealed.length} (${accepted} accepted as false alarms)`);

  const unlabelled = await prisma.anomalyLog.count({ where: { resolution: null } });
  console.log(`\nFlags without a verdict yet: ${unlabelled}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
