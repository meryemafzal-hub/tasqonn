// Label colours and the board filter. Plain functions, no React, so they are easy to check.

// The same colour names as backend/services/labels.js. Class names are written out in full
// so Tailwind keeps them in the build.
export const LABEL_COLORS = {
  slate: "border-slate-400/30 bg-slate-400/15 text-slate-200",
  red: "border-red-500/30 bg-red-500/15 text-red-300",
  orange: "border-orange-500/30 bg-orange-500/15 text-orange-300",
  amber: "border-amber-500/30 bg-amber-500/15 text-amber-300",
  green: "border-emerald-500/30 bg-emerald-500/15 text-emerald-300",
  teal: "border-teal-500/30 bg-teal-500/15 text-teal-300",
  sky: "border-sky-500/30 bg-sky-500/15 text-sky-300",
  violet: "border-violet-500/30 bg-violet-500/15 text-violet-300",
  pink: "border-pink-500/30 bg-pink-500/15 text-pink-300",
};

export const COLOR_NAMES = Object.keys(LABEL_COLORS);

export function labelClasses(color) {
  return LABEL_COLORS[color] || LABEL_COLORS.slate;
}

// An empty filter shows every task.
export const EMPTY_FILTER = { text: "", assignee: "", label: "", priority: "", due: "" };

export function isFilterActive(filter) {
  return Object.values(filter).some((v) => v !== "");
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Due dates are stored as midnight UTC, so compare whole days in UTC.
function dayNumber(date) {
  const d = new Date(date);
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / DAY_MS);
}

function matchesDue(task, due, now) {
  if (!due) return true;
  if (due === "none") return !task.dueDate;
  if (!task.dueDate) return false;
  const days = dayNumber(task.dueDate) - dayNumber(now);
  if (due === "overdue") return days < 0 && task.status !== "DONE";
  if (due === "week") return days >= 0 && days <= 7;
  return true;
}

// Does one task pass the filter? Every part that is set must match.
// assignee: a user id as text, or "none" for unassigned. label: a label id as text.
export function matchesFilter(task, filter, now = new Date()) {
  const text = filter.text.trim().toLowerCase();
  if (text) {
    const haystack = `${task.title} ${task.description || ""} #${task.id}`.toLowerCase();
    if (!haystack.includes(text)) return false;
  }
  if (filter.assignee === "none" && task.assignedToId) return false;
  if (filter.assignee && filter.assignee !== "none" && String(task.assignedToId) !== filter.assignee) return false;
  if (filter.label && !(task.labels || []).some((l) => String(l.id) === filter.label)) return false;
  if (filter.priority && task.priority !== filter.priority) return false;
  return matchesDue(task, filter.due, now);
}
