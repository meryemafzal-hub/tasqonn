// Skill-based auto-assignment as a pure function (no Prisma, no I/O), so it can be unit-tested.
//
// Method: weighted sum model (Fishburn, 1967), also called simple additive weighting,
// over two criteria that are first normalised to 0..1 so they can be compared:
//
//   skillMatch(m) = sum of m's levels in the task's required skills / (MAX_LEVEL x number of required skills)
//   load(m)       = open tasks of m / most open tasks of anyone in the team
//   score(m)      = W_SKILL x skillMatch(m) - (1 - W_SKILL) x load(m)
//
// The member with the highest score wins. Ties go to the member with fewer open tasks,
// then to the lower user id, so the result never depends on the order of the list.

const MIN_LEVEL = 1;
const MAX_LEVEL = 5;
const W_SKILL = 0.7; // weight of skill match; workload gets the remaining 0.3

const round3 = (n) => Math.round(n * 1000) / 1000;

// Keep a skill level inside 1..5 so skillMatch stays inside 0..1.
function clampLevel(level) {
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Number(level) || MIN_LEVEL));
}

// How well one member covers the required skills: 0 = none of them, 1 = all of them at level 5.
// A task with no required skills gives 0 to everyone, so workload alone decides.
function skillMatch(memberSkills, requiredSkillIds) {
  if (requiredSkillIds.length === 0) return 0;
  const required = new Set(requiredSkillIds);
  const total = memberSkills
    .filter((s) => required.has(s.skillId))
    .reduce((sum, s) => sum + clampLevel(s.level), 0);
  return total / (MAX_LEVEL * required.size);
}

// Score and rank every candidate, best first.
// candidates: [{ id, name, skills: [{ skillId, level }], openTasks }]
// returns:    [{ id, name, skillMatch, load, openTasks, score }]
function rankCandidates({ requiredSkillIds, candidates, wSkill = W_SKILL }) {
  const maxOpen = Math.max(0, ...candidates.map((c) => c.openTasks));

  const scored = candidates.map((c) => {
    const match = skillMatch(c.skills, requiredSkillIds);
    const load = maxOpen === 0 ? 0 : c.openTasks / maxOpen;
    return {
      id: c.id,
      name: c.name,
      skillMatch: round3(match),
      load: round3(load),
      openTasks: c.openTasks,
      score: round3(wSkill * match - (1 - wSkill) * load),
    };
  });

  return scored.sort((a, b) => b.score - a.score || a.openTasks - b.openTasks || a.id - b.id);
}

// A one-line reason for the supervisor, e.g. "skill match 80%, 2 open tasks (score 0.46)".
function explainChoice(winner) {
  const pct = Math.round(winner.skillMatch * 100);
  const tasks = `${winner.openTasks} open task${winner.openTasks === 1 ? "" : "s"}`;
  return `skill match ${pct}%, ${tasks} (score ${winner.score})`;
}

module.exports = { MIN_LEVEL, MAX_LEVEL, W_SKILL, clampLevel, skillMatch, rankCandidates, explainChoice };
