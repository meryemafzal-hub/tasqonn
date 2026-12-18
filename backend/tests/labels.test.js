const test = require("node:test");
const assert = require("node:assert");
const { MAX_LABEL_NAME, checkLabelInput, checkTaskLabelIds, flattenLabels } = require("../services/labels");

test("new label: needs a name and a known colour", () => {
  assert.deepStrictEqual(checkLabelInput({ name: "  Bug ", color: "red" }), { value: { name: "Bug", color: "red" } });
  assert.ok(checkLabelInput({ name: "", color: "red" }).error);
  assert.ok(checkLabelInput({ name: "Bug" }).error); // no colour
  assert.ok(checkLabelInput({ name: "Bug", color: "neon" }).error);
  assert.ok(checkLabelInput({ name: "x".repeat(MAX_LABEL_NAME + 1), color: "red" }).error);
});

test("editing a label: either field may be left out, but not both", () => {
  assert.deepStrictEqual(checkLabelInput({ color: "sky" }, { partial: true }), { value: { color: "sky" } });
  assert.deepStrictEqual(checkLabelInput({ name: "UI" }, { partial: true }), { value: { name: "UI" } });
  assert.ok(checkLabelInput({}, { partial: true }).error);
  assert.ok(checkLabelInput({ color: "neon" }, { partial: true }).error);
});

test("task labels: only labels of the task's own project, each once", () => {
  assert.deepStrictEqual(checkTaskLabelIds([3, "1", 3], [1, 2, 3]), { ids: [3, 1] });
  assert.deepStrictEqual(checkTaskLabelIds([], [1, 2]), { ids: [] }); // clearing all labels
  assert.ok(checkTaskLabelIds([1, 9], [1, 2]).error.includes("9"));
  assert.ok(checkTaskLabelIds("1", [1]).error);
});

test("join rows become a plain list sorted by name", () => {
  const rows = [
    { label: { id: 2, name: "UI", color: "sky", projectId: 1 } },
    { label: { id: 1, name: "Bug", color: "red", projectId: 1 } },
  ];
  assert.deepStrictEqual(flattenLabels(rows), [
    { id: 1, name: "Bug", color: "red" },
    { id: 2, name: "UI", color: "sky" },
  ]);
  assert.deepStrictEqual(flattenLabels(undefined), []);
});
