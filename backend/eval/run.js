// Evaluation harness: injected-anomaly experiment.
//
//   node eval/run.js            -> prints a table and writes ../docs/EVALUATION_RESULTS.md
//
// WHAT THIS IS: a simulation. It builds synthetic "completed tasks", injects known
// fraud of four kinds, then measures how well each detector finds them (precision/recall).
// The detectors are the REAL functions used by the app (services/rules.js,
// githubVerification.js, evidenceAnalysis.js, riskScoring.js).
//
// WHAT THIS IS NOT: evidence about real students. Every probability below is an
// ASSUMPTION written by us, and the results depend on them. The pilot study (see
// docs/EVALUATION_PROTOCOL.md) is what measures reality; use this harness to test the
// pipeline and to show how each rule behaves, and say so in the report.
const fs = require("fs");
const path = require("path");
const {
  ruleNoEvidence,
  ruleSpeed,
  ruleBulkClosure,
  ruleExactDuplicate,
  ruleDailyHours,
  ruleUnsupportedHours,
} = require("../services/rules");
const { evaluateGithub } = require("../services/githubVerification");
const { isNearDuplicate, hammingDistance, evaluateEvidenceTime } = require("../services/evidenceAnalysis");
const { scoreTask } = require("../services/riskScoring");

// ---------------------------------------------------------------- random numbers
// Seeded generator so every run with the same seed gives identical results.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------ ASSUMPTIONS (edit here)
const ASSUME = {
  tasksPerRun: 300,
  fraudRate: 0.2, // share of tasks that are fraudulent
  codeTaskShare: 0.55, // share of tasks that are tracked through GitHub

  // Honest behaviour that can look suspicious (these cause false positives)
  honest: {
    forgetsEvidence: 0.1,
    veryFastTinyTask: 0.02,
    endOfSprintBulkClose: 0.05,
    unmergedAtClose: 0.08,
    ciFailureAfterMerge: 0.06,
    tinyFixLongDebugging: 0.05,
    legitScreenshotReuse: 0.03, // same dashboard screenshot on two related tasks
    wrongClockPhoto: 0.02,
    hasExifPhoto: 0.3,
    crunchDay: 0.03, // a real 12-15h day, for example before a deadline
  },

  // How each fraud type shows up (these decide recall)
  fraud: {
    recycledImageResaved: 0.85, // otherwise it is a byte-identical copy
    recycledImageBitFlipRate: 0.05, // re-save noise: each of 64 hash bits flips with this chance
    recycledHasOldExif: 0.4,
    ghostNoEvidence: 0.5,
    ghostOnTopOfRealDay: 0.5, // invented hours added to a day that already has real work
    ghostNoPullRequest: 0.6, // for code tasks
    bulkNoEvidence: 0.8,
    bulkSeenInWindow: 0.85,
    impersonationOnlyCodeTasks: true,
  },
};

const FRAUD_TYPES = ["FAKE_EVIDENCE", "GHOST_HOURS", "BULK_CLOSED", "IMPERSONATION"];
const THRESHOLD = 50; // chosen BEFORE running, not tuned on the results

// ------------------------------------------------------------------- generator
function randomHash(rand) {
  let bits = "";
  for (let i = 0; i < 64; i++) bits += rand() < 0.5 ? "1" : "0";
  return BigInt("0b" + bits).toString(16).padStart(16, "0");
}

function flipBits(hex, rate, rand) {
  let value = BigInt("0x" + hex);
  for (let i = 0n; i < 64n; i++) if (rand() < rate) value ^= 1n << i;
  return value.toString(16).padStart(16, "0");
}

function generate(seed) {
  const rand = mulberry32(seed);
  const a = ASSUME;
  const pool = []; // image hashes already used on earlier tasks: { hash, sha }
  const tasks = [];

  for (let id = 1; id <= a.tasksPerRun; id++) {
    const fraud = rand() < a.fraudRate ? FRAUD_TYPES[Math.floor(rand() * FRAUD_TYPES.length)] : null;
    const isCode = rand() < a.codeTaskShare;

    // ---- honest baseline for every field
    const t = {
      id,
      label: fraud,
      isCode,
      hoursLogged: Math.round((0.5 + rand() * 7) * 4) / 4,
      ageMinutes: 60 + rand() * 6000,
      evidenceCount: rand() < a.honest.forgetsEvidence ? 0 : 1 + Math.floor(rand() * 2),
      imageHash: null,
      sha: null,
      reusesSha: false,
      exifTakenAt: null,
      taskCreatedAt: new Date("2026-03-10T09:00:00Z"),
      closedInWindow: rand() < a.honest.endOfSprintBulkClose ? 3 : 1,
      pr: null,
      assigneeLogin: "student",
    };
    if (rand() < a.honest.veryFastTinyTask) {
      t.ageMinutes = 2;
      t.hoursLogged = 0.1;
    }

    if (isCode) {
      const tiny = rand() < a.honest.tinyFixLongDebugging;
      t.pr = {
        prNumber: id,
        authorLogin: "student",
        merged: rand() >= a.honest.unmergedAtClose,
        additions: tiny ? 2 : Math.round(5 + rand() * 300),
        deletions: tiny ? 1 : Math.round(rand() * 60),
        ciState: rand() < a.honest.ciFailureAfterMerge ? "failure" : "success",
      };
      if (tiny) t.hoursLogged = Math.max(t.hoursLogged, 3);
    }

    if (t.evidenceCount > 0) {
      t.imageHash = randomHash(rand);
      t.sha = "sha-" + id;
      if (rand() < a.honest.hasExifPhoto) {
        const wrongClock = rand() < a.honest.wrongClockPhoto;
        t.exifTakenAt = new Date(t.taskCreatedAt.getTime() + (wrongClock ? -5 : 1) * 24 * 3600 * 1000);
      }
      // honest reuse of a related screenshot
      if (pool.length > 0 && rand() < a.honest.legitScreenshotReuse) {
        t.imageHash = flipBits(pool[Math.floor(rand() * pool.length)].hash, 0.03, rand);
      }
    }

    // ---- inject fraud
    if (fraud === "FAKE_EVIDENCE" && pool.length > 0) {
      const source = pool[Math.floor(rand() * pool.length)];
      t.evidenceCount = Math.max(t.evidenceCount, 1);
      if (rand() < a.fraud.recycledImageResaved) {
        t.imageHash = flipBits(source.hash, a.fraud.recycledImageBitFlipRate, rand);
        t.sha = "sha-" + id; // bytes changed, so SHA-256 differs
      } else {
        t.imageHash = source.hash;
        t.sha = source.sha; // identical bytes
        t.reusesSha = true;
      }
      if (rand() < a.fraud.recycledHasOldExif) {
        t.exifTakenAt = new Date(t.taskCreatedAt.getTime() - 12 * 24 * 3600 * 1000);
      }
    } else if (fraud === "FAKE_EVIDENCE") {
      t.label = null; // nothing to copy from yet, so this task stays honest
    }

    if (fraud === "GHOST_HOURS") {
      t.hoursLogged = [4, 6, 8][Math.floor(rand() * 3)] + (rand() < 0.3 ? 0.5 : 0);
      if (rand() < a.fraud.ghostNoEvidence) {
        t.evidenceCount = 0;
        t.imageHash = null;
      }
      if (isCode && rand() < a.fraud.ghostNoPullRequest) t.pr = null;
    }

    if (fraud === "BULK_CLOSED") {
      t.hoursLogged = 0.25;
      t.ageMinutes = 400 + rand() * 3000;
      if (rand() < a.fraud.bulkSeenInWindow) t.closedInWindow = 3 + Math.floor(rand() * 4);
      if (rand() < a.fraud.bulkNoEvidence) {
        t.evidenceCount = 0;
        t.imageHash = null;
      }
    }

    if (fraud === "IMPERSONATION") {
      if (!isCode) {
        t.label = null; // cannot happen without a PR
      } else {
        t.pr.authorLogin = "someone-else";
      }
    }

    if (t.imageHash) pool.push({ hash: t.imageHash, sha: t.sha });
    t.poolSnapshot = pool.slice(0, pool.length - (t.imageHash ? 1 : 0)); // images from EARLIER tasks
    tasks.push(t);
  }
  return tasks;
}

// Total hours the member claims for the day of each task, for ruleDailyHours.
// It has its own random generator, so every other field is exactly what it was before this
// rule existed. That is what makes the before/after rows in the results comparable.
function addDailyHours(tasks, seed) {
  const rand = mulberry32(seed + 500000);
  for (const t of tasks) {
    const crunch = rand() < ASSUME.honest.crunchDay;
    const otherWork = rand(); // 0..1, how full the rest of the day is
    const onTop = rand() < ASSUME.fraud.ghostOnTopOfRealDay;
    if (t.label === "GHOST_HOURS") {
      t.dayHours = t.hoursLogged + (onTop ? 3 + otherWork * 5 : 0); // 3-8h of real work
    } else if (crunch) {
      t.dayHours = 12 + otherWork * 3;
    } else {
      // an ordinary day: up to 9h in total, including this task
      t.dayHours = t.hoursLogged + otherWork * Math.max(0, 9 - t.hoursLogged);
    }
  }
  return tasks;
}

// ------------------------------------------------------------------ detectors
// Each detector returns a list of flags ({ type, score }) for one task.

// Baseline 0: the original TasqOn rules (evidence present? too fast? identical file?).
function detectorOriginal(t) {
  const flags = [
    ruleNoEvidence({ status: "DONE", evidenceCount: t.evidenceCount }),
    ruleSpeed({ status: "DONE", ageMinutes: t.ageMinutes, hoursLogged: t.hoursLogged }),
    ruleExactDuplicate({ fileHash: t.sha, otherTaskHashes: t.poolSnapshot.map((p) => p.sha) }),
  ];
  return flags.filter(Boolean);
}

// Baseline 1: "commit counts alone" - for code tasks, flag when there is no merged PR
// or only a trivial amount of code.
function detectorCommitsOnly(t) {
  if (!t.isCode) return [];
  const lines = t.pr ? t.pr.additions + t.pr.deletions : 0;
  if (!t.pr || !t.pr.merged || lines < 5) return [{ type: "FEW_COMMITS", score: 100 }];
  return [];
}

// Every rule except the two ghost-hours rules (the app before they were added).
function detectorWithoutHours(t) {
  const flags = detectorOriginal(t);
  const bulk = ruleBulkClosure({ actorName: "student", closedInWindow: t.closedInWindow });
  if (bulk) flags.push(bulk);

  if (t.pr) {
    flags.push(
      ...evaluateGithub({
        assignee: { githubLogin: t.assigneeLogin },
        pullRequests: [t.pr],
        hoursLogged: t.hoursLogged,
      })
    );
  }

  if (t.imageHash) {
    const match = t.poolSnapshot.find((p) => isNearDuplicate(t.imageHash, p.hash));
    if (match) {
      flags.push({
        type: "DUPLICATE_UPLOAD",
        score: 85,
        message: `perceptual distance ${hammingDistance(t.imageHash, match.hash)}/64`,
      });
    }
  }
  const timeFlag = evaluateEvidenceTime({ exifTakenAt: t.exifTakenAt, taskCreatedAt: t.taskCreatedAt });
  if (timeFlag) flags.push(timeFlag);
  return flags;
}

function unsupportedHours(t) {
  return ruleUnsupportedHours({
    status: "DONE",
    hoursLogged: t.hoursLogged,
    evidenceCount: t.evidenceCount,
    pullRequestCount: t.pr ? 1 : 0,
  });
}

function dailyHours(t) {
  return ruleDailyHours({ memberName: "student", workDate: "2026-03-10", hoursThatDay: t.dayHours });
}

// Proposed: every rule in the app.
function detectorProposed(t) {
  return [...detectorWithoutHours(t), unsupportedHours(t), dailyHours(t)].filter(Boolean);
}

const isRisky = (flags) => scoreTask(flags).score >= THRESHOLD;

const DETECTORS = [
  { name: "Original rules (NO_EVIDENCE, SPEED, SHA-256 duplicate)", run: (t) => detectorOriginal(t).length > 0 },
  { name: "Commit count only (no merged PR or trivial code)", run: (t) => detectorCommitsOnly(t).length > 0 },
  { name: "Before ghost-hours rules: any rule fires", run: (t) => detectorWithoutHours(t).length > 0 },
  { name: "Proposed: any rule fires", run: (t) => detectorProposed(t).length > 0 },
  { name: `Before ghost-hours rules: combined risk score >= ${THRESHOLD}`, run: (t) => isRisky(detectorWithoutHours(t)) },
  { name: `+ UNSUPPORTED_HOURS only: score >= ${THRESHOLD}`, run: (t) => isRisky([...detectorWithoutHours(t), unsupportedHours(t)].filter(Boolean)) },
  { name: `+ DAILY_HOURS_LIMIT only: score >= ${THRESHOLD}`, run: (t) => isRisky([...detectorWithoutHours(t), dailyHours(t)].filter(Boolean)) },
  { name: `Proposed: combined risk score >= ${THRESHOLD}`, run: (t) => isRisky(detectorProposed(t)) },
];

// -------------------------------------------------------------------- metrics
function evaluate(tasks, detect) {
  let tp = 0, fp = 0, fn = 0;
  const perType = Object.fromEntries(FRAUD_TYPES.map((f) => [f, { caught: 0, total: 0 }]));
  for (const t of tasks) {
    const flagged = detect(t);
    const fraud = t.label !== null;
    if (fraud) perType[t.label].total += 1;
    if (flagged && fraud) {
      tp += 1;
      perType[t.label].caught += 1;
    } else if (flagged) fp += 1;
    else if (fraud) fn += 1;
  }
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return { precision, recall, f1, perType };
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs) => {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length);
};
const fmt = (xs) => `${mean(xs).toFixed(2)} ± ${sd(xs).toFixed(2)}`;

function main() {
  const SEEDS = Array.from({ length: 30 }, (_, i) => 1000 + i);
  const runs = SEEDS.map((seed) => addDailyHours(generate(seed), seed));

  const rows = DETECTORS.map((d) => {
    const results = runs.map((tasks) => evaluate(tasks, d.run));
    const typeRecall = {};
    for (const f of FRAUD_TYPES) {
      const caught = results.reduce((s, r) => s + r.perType[f].caught, 0);
      const total = results.reduce((s, r) => s + r.perType[f].total, 0);
      typeRecall[f] = total ? caught / total : 0;
    }
    return {
      name: d.name,
      precision: fmt(results.map((r) => r.precision)),
      recall: fmt(results.map((r) => r.recall)),
      f1: fmt(results.map((r) => r.f1)),
      typeRecall,
    };
  });

  const fraudCount = runs.flat().filter((t) => t.label).length;
  const total = runs.flat().length;

  let md = "# Evaluation results (synthetic injected-anomaly experiment)\n\n";
  md += "> **Read this first.** These numbers come from a simulation (`backend/eval/run.js`). ";
  md += "The detectors are the real application code, but the *data* is generated from assumptions ";
  md += "listed at the top of that file. They show how each rule behaves and prove the pipeline works; ";
  md += "they are **not** a measurement of real students. The pilot study replaces them with real data.\n\n";
  md += `Setup: ${SEEDS.length} runs x ${ASSUME.tasksPerRun} tasks (${total} tasks, ${fraudCount} injected frauds, `;
  md += `${(100 * fraudCount / total).toFixed(1)}%). Mean ± standard deviation over runs. Score threshold ${THRESHOLD} fixed before running.\n\n`;
  md += "| Detector | Precision | Recall | F1 |\n|---|---|---|---|\n";
  rows.forEach((r) => (md += `| ${r.name} | ${r.precision} | ${r.recall} | ${r.f1} |\n`));
  md += "\n## Recall by injected fraud type\n\n";
  md += `| Detector | ${FRAUD_TYPES.join(" | ")} |\n|---|${FRAUD_TYPES.map(() => "---").join("|")}|\n`;
  rows.forEach((r) => (md += `| ${r.name} | ${FRAUD_TYPES.map((f) => r.typeRecall[f].toFixed(2)).join(" | ")} |\n`));
  md += "\n## Limitations (state these in the report)\n\n";
  md += "- **Circularity.** The fraud generator injects exactly the signals the rules look for, so high recall on FAKE_EVIDENCE and IMPERSONATION is partly by construction. Real students will cheat in ways the rules do not anticipate.\n";
  md += "- **Task-level scoring cannot see round-number or bursty time logging.** The member-level model in `services/riskScoring.js` covers those, and this harness does not yet evaluate it.\n";
  md += "- **Ghost hours are still only partly detectable.** Invented hours on a task that has some evidence, on a day with a believable total, look the same as real work to every rule here.\n";
  md += "- **The daily total is simulated from our own assumptions** (`crunchDay`, `ghostOnTopOfRealDay`), so the gain from `DAILY_HOURS_LIMIT` depends on them. `UNSUPPORTED_HOURS` uses only data that was already in the simulation.\n";
  md += "- The limits and scores of the two ghost-hours rules were fixed before this run and not tuned on the results. The simulated tasks are identical in the before and after rows.\n";
  md += "- **Precision is moderate** because honest behaviour (forgotten evidence, end-of-sprint closing, tiny fixes after long debugging) also trips the rules. The pilot shows how often this happens for real.\n";
  md += "- All probabilities are assumptions. Changing them changes the numbers; run the harness with different assumptions as a sensitivity analysis.\n";
  md += "\n## Assumptions used\n\n```json\n" + JSON.stringify(ASSUME, null, 2) + "\n```\n";

  console.log(md);
  const out = path.join(__dirname, "..", "..", "docs", "EVALUATION_RESULTS.md");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, md);
  console.log(`\nWritten to ${out}`);
}

if (require.main === module) main();
module.exports = { generate, addDailyHours, evaluate, DETECTORS, FRAUD_TYPES, ASSUME };
