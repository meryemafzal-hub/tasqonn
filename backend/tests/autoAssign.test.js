const test = require("node:test");
const assert = require("node:assert");
const { MAX_LEVEL, W_SKILL, clampLevel, skillMatch, rankCandidates, explainChoice } = require("../services/autoAssign");

const member = (id, skills, openTasks) => ({ id, name: `M${id}`, skills, openTasks });

test("skill match is normalised to 0..1", () => {
  // Two required skills; levels 5 and 3 out of a possible 10.
  assert.strictEqual(skillMatch([{ skillId: 1, level: 5 }, { skillId: 2, level: 3 }], [1, 2]), 0.8);
  assert.strictEqual(skillMatch([{ skillId: 1, level: 5 }, { skillId: 2, level: 5 }], [1, 2]), 1);
  assert.strictEqual(skillMatch([{ skillId: 9, level: 5 }], [1, 2]), 0); // unrelated skill
  assert.strictEqual(skillMatch([{ skillId: 1, level: 5 }], []), 0); // no required skills
});

test("levels outside 1..5 are clamped, so the match never passes 1", () => {
  assert.strictEqual(clampLevel(99), MAX_LEVEL);
  assert.strictEqual(clampLevel(0), 1);
  assert.strictEqual(skillMatch([{ skillId: 1, level: 50 }], [1]), 1);
});

test("the better-skilled member wins when workloads are equal", () => {
  const ranked = rankCandidates({
    requiredSkillIds: [1],
    candidates: [member(1, [{ skillId: 1, level: 2 }], 1), member(2, [{ skillId: 1, level: 5 }], 1)],
  });
  assert.strictEqual(ranked[0].id, 2);
});

test("workload counts: a strong but overloaded member can lose to a free one", () => {
  // M1: match 1.0, load 1.0 -> 0.7 - 0.3 = 0.4.  M2: match 0.6, load 0 -> 0.42.
  const ranked = rankCandidates({
    requiredSkillIds: [1],
    candidates: [member(1, [{ skillId: 1, level: 5 }], 6), member(2, [{ skillId: 1, level: 3 }], 0)],
  });
  assert.strictEqual(ranked[0].id, 2);
  assert.strictEqual(ranked[0].score, 0.42);
  assert.strictEqual(ranked[1].score, 0.4);
});

test("no required skills: the least-loaded member wins", () => {
  const ranked = rankCandidates({
    requiredSkillIds: [],
    candidates: [member(1, [], 3), member(2, [], 1), member(3, [], 2)],
  });
  assert.deepStrictEqual(ranked.map((r) => r.id), [2, 3, 1]);
});

test("ties go to fewer open tasks, then to the lower id, whatever the input order", () => {
  const a = member(7, [], 0);
  const b = member(3, [], 0);
  assert.strictEqual(rankCandidates({ requiredSkillIds: [], candidates: [a, b] })[0].id, 3);
  assert.strictEqual(rankCandidates({ requiredSkillIds: [], candidates: [b, a] })[0].id, 3);
});

test("nobody has open tasks: load is 0 for everyone, not a division by zero", () => {
  const ranked = rankCandidates({ requiredSkillIds: [1], candidates: [member(1, [{ skillId: 1, level: 5 }], 0)] });
  assert.strictEqual(ranked[0].load, 0);
  assert.strictEqual(ranked[0].score, W_SKILL);
});

test("the weight can be changed for a sensitivity check", () => {
  const candidates = [member(1, [{ skillId: 1, level: 5 }], 6), member(2, [{ skillId: 1, level: 3 }], 0)];
  // With skill weighted at 0.9 the strong member wins despite the load.
  assert.strictEqual(rankCandidates({ requiredSkillIds: [1], candidates, wSkill: 0.9 })[0].id, 1);
});

test("explanation names the match and the workload", () => {
  assert.strictEqual(
    explainChoice({ skillMatch: 0.8, openTasks: 2, score: 0.46 }),
    "skill match 80%, 2 open tasks (score 0.46)"
  );
});
