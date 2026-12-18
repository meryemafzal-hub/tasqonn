// Shared presentational tokens + helpers used across the app.
// Purely visual — no business logic.

export const STATUS_META = {
  TODO: { label: "To Do", dot: "bg-zinc-400", text: "text-zinc-400", tint: "bg-zinc-500/10 text-zinc-300 border-zinc-500/20" },
  IN_PROGRESS: { label: "In Progress", dot: "bg-blue-500", text: "text-blue-400", tint: "bg-blue-500/10 text-blue-300 border-blue-500/20" },
  IN_REVIEW: { label: "In Review", dot: "bg-violet-500", text: "text-violet-400", tint: "bg-violet-500/10 text-violet-300 border-violet-500/20" },
  DONE: { label: "Done", dot: "bg-emerald-500", text: "text-emerald-400", tint: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20" },
};

export const PRIORITY_META = {
  LOW: { label: "Low", dot: "bg-slate-400", tint: "bg-slate-500/10 text-slate-300 border-slate-500/20" },
  MEDIUM: { label: "Medium", dot: "bg-amber-400", tint: "bg-amber-500/10 text-amber-300 border-amber-500/20" },
  HIGH: { label: "High", dot: "bg-rose-500", tint: "bg-rose-500/10 text-rose-300 border-rose-500/20" },
};

export const EVIDENCE_STATUS_META = {
  PENDING: "bg-amber-500/10 text-amber-300 border-amber-500/20",
  APPROVED: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
  REJECTED: "bg-rose-500/10 text-rose-300 border-rose-500/20",
};

export const SEVERITY_META = {
  LOW: "bg-slate-500/10 text-slate-300 border-slate-500/20",
  MEDIUM: "bg-amber-500/10 text-amber-300 border-amber-500/20",
  HIGH: "bg-rose-500/10 text-rose-300 border-rose-500/20",
};

// Chart bar colors, softened per the redesign brief.
export function hoursColor(h) {
  if (h > 45) return "#fb7185"; // rose-400
  if (h >= 30) return "#fbbf24"; // amber-400
  return "#34d399"; // emerald-400
}

export function initialsOf(name = "") {
  return name
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// Deterministic gradient per name so avatars feel personal but stable.
const AVATAR_GRADIENTS = [
  "linear-gradient(135deg,#6366f1,#a78bfa)",
  "linear-gradient(135deg,#8b5cf6,#ec4899)",
  "linear-gradient(135deg,#3b82f6,#06b6d4)",
  "linear-gradient(135deg,#f59e0b,#ef4444)",
  "linear-gradient(135deg,#10b981,#3b82f6)",
  "linear-gradient(135deg,#ec4899,#f43f5e)",
];

export function avatarGradient(name = "") {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return AVATAR_GRADIENTS[sum % AVATAR_GRADIENTS.length];
}

// Hours as a short duration: "25m", "6.5h", "3.2d". null/undefined shows a dash.
export function fmtDuration(hours) {
  if (hours === null || hours === undefined) return "—";
  if (hours < 1) return `${Math.round(hours * 60)}m`;
  if (hours < 48) return `${Math.round(hours * 10) / 10}h`;
  return `${Math.round((hours / 24) * 10) / 10}d`;
}

// Which group a task falls in on the My Tasks page, by its due date (the user's own day).
export const DUE_GROUPS = ["Overdue", "Today", "This week", "Later", "No due date"];

export function dueGroup(dueDate, now = new Date()) {
  if (!dueDate) return "No due date";
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((startOfDay(new Date(dueDate)) - startOfDay(now)) / 86400000);
  if (days < 0) return "Overdue";
  if (days === 0) return "Today";
  if (days <= 7) return "This week";
  return "Later";
}
