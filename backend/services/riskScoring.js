// Explainable risk scoring.
//
// Two scores, both 0-100, both with a list of human-readable reasons:
//   * task risk   - how suspicious is this task's completion?   (scoreTask)
//   * member risk - how unusual is this member's working pattern compared with the
//                   rest of the team and with common-sense limits? (scoreMembers)
//
// No machine learning is used on purpose: every number can be traced to a rule or a
// statistic, which matters when a supervisor has to justify a decision to a student.
// All functions are pure (plain objects in, plain objects out) so they can be unit-tested
// and reused by the evaluation harness.

// ------------------------------------------------------------ statistics helpers

function mean(values) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

function stdDev(values) {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / values.length);
}

function quantile(sorted, q) {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

// z-score: how many standard deviations a value is above the team mean.
function zScore(value, values) {
  const sd = stdDev(values);
  return sd === 0 ? 0 : (value - mean(values)) / sd;
}

// IQR fence: values above Q3 + 1.5*IQR are statistical outliers.
function upperFence(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  return q3 + 1.5 * (q3 - q1);
}

// Gini coefficient of a list of workloads: 0 = perfectly even, towards 1 = one person does it all.
function gini(values) {
  const n = values.length;
  const total = values.reduce((a, b) => a + b, 0);
  if (n === 0 || total === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  let weighted = 0;
  sorted.forEach((v, i) => {
    weighted += (i + 1) * v;
  });
  return (2 * weighted) / (n * total) - (n + 1) / n;
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));

// ------------------------------------------------------------------- task risk

// Combine the open flags on one task with a "noisy-OR":
//   risk = 100 * (1 - (1 - s1/100) * (1 - s2/100) * ...)
// One flag keeps its own score; each extra flag pushes the risk higher but never above 100.
// flags: [{ type, score, message, resolved, resolution }]
function scoreTask(flags) {
  const active = flags.filter((f) => !f.resolved && f.score != null);
  let remaining = 1;
  for (const f of active) remaining *= 1 - f.score / 100;
  return {
    score: Math.round(100 * (1 - remaining)),
    reasons: active.map((f) => ({ type: f.type, score: f.score, message: f.message })),
  };
}

// ----------------------------------------------------------------- member risk

// The features, how much each can contribute, and the value at which it is "fully suspicious".
// Keeping them in one table makes the model easy to explain and to tune in the thesis.
const FEATURES = [
  {
    key: "roundHoursShare",
    label: "Round-number time logging",
    weight: 20,
    cap: 0.8,
    describe: (v) => `${pct(v)} of time logs are whole numbers of 4+ hours`,
  },
  {
    key: "burstLogShare",
    label: "Time logged in bursts",
    weight: 20,
    cap: 0.7,
    describe: (v) => `${pct(v)} of time logs were entered in bursts of 4+ within an hour`,
  },
  {
    key: "doneWithoutEvidenceShare",
    label: "Completed tasks without evidence",
    weight: 25,
    cap: 0.8,
    describe: (v) => `${pct(v)} of completed tasks have no evidence`,
  },
  {
    key: "hoursPerEvidence",
    label: "Hours claimed per evidence file",
    weight: 15,
    cap: 20,
    describe: (v) => `${v.toFixed(1)} hours logged per evidence file`,
  },
  {
    key: "flagRate",
    label: "Flags per completed task",
    weight: 20,
    cap: 1,
    describe: (v) => `${v.toFixed(2)} open flags per completed task`,
  },
];

function pct(v) {
  return `${Math.round(v * 100)}%`;
}

// Turn raw logs/tasks into the feature values for ONE member.
// input: { timeLogs: [{hours, loggedAt, taskId}], tasks: [{status, evidenceCount, openFlags}] }
function memberFeatures({ timeLogs, tasks }) {
  const done = tasks.filter((t) => t.status === "DONE");
  const totalHours = timeLogs.reduce((s, l) => s + l.hours, 0);
  const evidenceTotal = tasks.reduce((s, t) => s + t.evidenceCount, 0);

  // Whole-number logs of 4+ hours ("8h", "6h") look made-up more often than "3.25h".
  const round = timeLogs.filter((l) => l.hours >= 4 && Number.isInteger(l.hours)).length;

  // A log is "in a burst" if 3 other logs fall within one hour of it.
  const times = timeLogs.map((l) => new Date(l.loggedAt).getTime()).sort((a, b) => a - b);
  const HOUR = 60 * 60 * 1000;
  let inBurst = 0;
  times.forEach((t) => {
    const near = times.filter((u) => Math.abs(u - t) <= HOUR).length;
    if (near >= 4) inBurst += 1;
  });

  return {
    roundHoursShare: timeLogs.length ? round / timeLogs.length : 0,
    burstLogShare: timeLogs.length ? inBurst / timeLogs.length : 0,
    doneWithoutEvidenceShare: done.length ? done.filter((t) => t.evidenceCount === 0).length / done.length : 0,
    hoursPerEvidence: totalHours > 0 ? totalHours / Math.max(evidenceTotal, 1) : 0,
    flagRate: done.length ? done.reduce((s, t) => s + t.openFlags, 0) / done.length : 0,
    totalHours,
    doneCount: done.length,
  };
}

// Score every member of a team.
// members: [{ id, name, timeLogs, tasks }]  ->  [{ id, name, score, reasons, features }]
function scoreMembers(members) {
  const withFeatures = members.map((m) => ({ ...m, features: memberFeatures(m) }));
  const weightSum = FEATURES.reduce((s, f) => s + f.weight, 0);

  // Peer comparison needs enough people to mean anything.
  const usePeers = withFeatures.length >= 4;
  const hoursFence = usePeers ? upperFence(withFeatures.map((m) => m.features.totalHours)) : Infinity;

  const result = withFeatures.map((m) => {
    let points = 0;
    const reasons = [];

    for (const f of FEATURES) {
      const value = m.features[f.key];
      let level = clamp01(value / f.cap); // how far towards "fully suspicious"
      let peerNote = "";

      if (usePeers) {
        const peerValues = withFeatures.map((o) => o.features[f.key]);
        const z = zScore(value, peerValues);
        const outlier = value > upperFence(peerValues) && value > 0;
        if (outlier || z >= 2) {
          level = Math.max(level, 0.7); // clearly different from teammates
          peerNote = ` (z=${z.toFixed(1)} vs teammates${outlier ? ", IQR outlier" : ""})`;
        }
      }

      points += f.weight * level;
      if (level >= 0.5) {
        reasons.push({ feature: f.key, label: f.label, level: Math.round(level * 100) / 100, message: f.describe(value) + peerNote });
      }
    }

    if (usePeers && m.features.totalHours > hoursFence) {
      reasons.push({
        feature: "totalHours",
        label: "Unusually many hours",
        level: 0.5,
        message: `${m.features.totalHours.toFixed(1)}h logged, above the team's IQR fence of ${hoursFence.toFixed(1)}h`,
      });
    }

    return {
      id: m.id,
      name: m.name,
      score: Math.round((points / weightSum) * 100),
      reasons,
      features: m.features,
    };
  });

  return result;
}

// Workload skew of a team: Gini coefficient of hours per member (0 even .. 1 one person).
function teamWorkloadSkew(members) {
  return gini(members.map((m) => memberFeatures(m).totalHours));
}

module.exports = {
  mean,
  stdDev,
  zScore,
  upperFence,
  gini,
  scoreTask,
  memberFeatures,
  scoreMembers,
  teamWorkloadSkew,
  FEATURES,
};
