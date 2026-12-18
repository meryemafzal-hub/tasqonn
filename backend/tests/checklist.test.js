const test = require("node:test");
const assert = require("node:assert");
const {
  MAX_ITEM_LENGTH,
  checkItemText,
  canEditChecklist,
  nextPosition,
  checklistProgress,
} = require("../services/checklist");

test("item text: trimmed, not empty, not too long", () => {
  assert.deepStrictEqual(checkItemText("  Write tests "), { text: "Write tests" });
  assert.ok(checkItemText("").error);
  assert.ok(checkItemText("   ").error);
  assert.ok(checkItemText(null).error);
  assert.ok(checkItemText("a".repeat(MAX_ITEM_LENGTH + 1)).error);
  assert.strictEqual(checkItemText("a".repeat(MAX_ITEM_LENGTH)).text.length, MAX_ITEM_LENGTH);
});

test("editing: a team supervisor or the assignee, nobody else", () => {
  assert.strictEqual(canEditChecklist({ isSupervisor: true, userId: 1, assigneeId: 2 }), true);
  assert.strictEqual(canEditChecklist({ isSupervisor: false, userId: 2, assigneeId: 2 }), true);
  assert.strictEqual(canEditChecklist({ isSupervisor: false, userId: 3, assigneeId: 2 }), false);
  assert.strictEqual(canEditChecklist({ isSupervisor: false, userId: 3, assigneeId: null }), false);
});

test("new items go after the last one, even with gaps", () => {
  assert.strictEqual(nextPosition([]), 0);
  assert.strictEqual(nextPosition([{ position: 0 }, { position: 4 }, { position: 2 }]), 5);
});

test("progress counts ticked items", () => {
  assert.deepStrictEqual(checklistProgress([]), { done: 0, total: 0 });
  assert.deepStrictEqual(checklistProgress([{ done: true }, { done: false }, { done: true }]), { done: 2, total: 3 });
});
