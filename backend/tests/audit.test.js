const test = require("node:test");
const assert = require("node:assert");
const { GENESIS_HASH, computeEntryHash, verifyEntries } = require("../services/audit");

// Build a small valid chain in memory.
function buildChain(n) {
  const rows = [];
  let prev = GENESIS_HASH;
  for (let i = 1; i <= n; i++) {
    const entry = {
      id: i,
      actorId: i,
      action: "task.status_changed",
      entity: "Task",
      entityId: i,
      payload: JSON.stringify({ to: "DONE" }),
      createdAt: new Date(Date.UTC(2026, 0, i)),
    };
    const hash = computeEntryHash(prev, entry);
    rows.push({ ...entry, prevHash: prev, hash });
    prev = hash;
  }
  return rows;
}

test("an untouched chain verifies", () => {
  assert.deepStrictEqual(verifyEntries(buildChain(5)), { valid: true, checked: 5 });
});

test("editing a row is detected at that row", () => {
  const rows = buildChain(5);
  rows[2].payload = JSON.stringify({ to: "TODO" });
  const result = verifyEntries(rows);
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.brokenAtId, 3);
});

test("deleting a row is detected at the next row", () => {
  const rows = buildChain(5);
  rows.splice(1, 1); // remove row id 2
  const result = verifyEntries(rows);
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.brokenAtId, 3);
});

test("an empty log is valid", () => {
  assert.strictEqual(verifyEntries([]).valid, true);
});
