// Task labels: pure helpers (no Prisma, no I/O) so they can be unit-tested.

// The colours a label can have. The frontend maps each name to its Tailwind classes (lib/labels.js).
const LABEL_COLORS = ["slate", "red", "orange", "amber", "green", "teal", "sky", "violet", "pink"];
const MAX_LABEL_NAME = 30;

// Check a label's name and colour. With partial = true (an edit), either may be left out.
// Returns { value: { name?, color? } } or { error }.
function checkLabelInput({ name, color }, { partial = false } = {}) {
  const value = {};
  if (name !== undefined || !partial) {
    if (typeof name !== "string" || name.trim().length === 0) return { error: "Label name is required" };
    if (name.trim().length > MAX_LABEL_NAME) return { error: `Label name must be at most ${MAX_LABEL_NAME} characters` };
    value.name = name.trim();
  }
  if (color !== undefined || !partial) {
    if (!LABEL_COLORS.includes(color)) return { error: `color must be one of: ${LABEL_COLORS.join(", ")}` };
    value.color = color;
  }
  if (Object.keys(value).length === 0) return { error: "Nothing to update" };
  return { value };
}

// The requested label ids as unique whole numbers, or { error } if any is not a label of this project.
// A task may only carry labels of its own project.
function checkTaskLabelIds(requested, projectLabelIds) {
  if (!Array.isArray(requested)) return { error: "labelIds must be a list" };
  const ids = [...new Set(requested.map(Number))];
  const allowed = new Set(projectLabelIds);
  const foreign = ids.filter((id) => !allowed.has(id));
  if (foreign.length > 0) return { error: `Not labels of this project: ${foreign.join(", ")}` };
  return { ids };
}

// Turn Prisma's join rows ({ label: {...} }) into a plain list of labels, sorted by name.
function flattenLabels(taskLabels = []) {
  return taskLabels
    .map((tl) => ({ id: tl.label.id, name: tl.label.name, color: tl.label.color }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

module.exports = { LABEL_COLORS, MAX_LABEL_NAME, checkLabelInput, checkTaskLabelIds, flattenLabels };
