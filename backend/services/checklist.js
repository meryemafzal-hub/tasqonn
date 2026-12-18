// Task checklists: pure helpers (no Prisma, no I/O) so they can be unit-tested.

const MAX_ITEM_LENGTH = 300;

// Check and tidy the text of a checklist item. Returns { text } or { error }.
function checkItemText(raw) {
  if (typeof raw !== "string") return { error: "Item text is required" };
  const text = raw.trim();
  if (text.length === 0) return { error: "Item cannot be empty" };
  if (text.length > MAX_ITEM_LENGTH) return { error: `Item must be at most ${MAX_ITEM_LENGTH} characters` };
  return { text };
}

// Who may add, tick, rename or delete items: a supervisor of the team, or the task's assignee.
// Other team members can see the checklist but not change it.
function canEditChecklist({ isSupervisor, userId, assigneeId }) {
  return isSupervisor === true || (assigneeId != null && assigneeId === userId);
}

// Position for a new item: after the last one.
function nextPosition(items) {
  return items.length === 0 ? 0 : Math.max(...items.map((i) => i.position)) + 1;
}

// How many items are ticked, out of how many. Shown on the card as "3/5".
function checklistProgress(items) {
  return { done: items.filter((i) => i.done).length, total: items.length };
}

module.exports = { MAX_ITEM_LENGTH, checkItemText, canEditChecklist, nextPosition, checklistProgress };
