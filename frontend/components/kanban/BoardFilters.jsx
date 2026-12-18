"use client";

import { Search, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EMPTY_FILTER, isFilterActive } from "@/lib/labels";

const SELECT_CLASS =
  "h-8 rounded-md border border-white/10 bg-[#0c1018] px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500/50";

// The filter bar above the board and calendar. It only changes what is shown, never the tasks.
export default function BoardFilters({ filter, onChange, members, labels, shown, total }) {
  const set = (key) => (e) => onChange({ ...filter, [key]: e.target.value });

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0c1018]/80 p-2.5">
      <div className="relative min-w-[180px] flex-1">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
        <Input
          value={filter.text}
          onChange={set("text")}
          placeholder="Search tasks…"
          className="h-8 pl-8 text-xs"
          aria-label="Search tasks"
        />
      </div>

      <select value={filter.assignee} onChange={set("assignee")} className={SELECT_CLASS} aria-label="Filter by assignee">
        <option value="">Anyone</option>
        <option value="none">Unassigned</option>
        {members.map((m) => (
          <option key={m.userId} value={String(m.userId)}>
            {m.user.name}
          </option>
        ))}
      </select>

      <select value={filter.label} onChange={set("label")} className={SELECT_CLASS} aria-label="Filter by label">
        <option value="">Any label</option>
        {labels.map((l) => (
          <option key={l.id} value={String(l.id)}>
            {l.name}
          </option>
        ))}
      </select>

      <select value={filter.priority} onChange={set("priority")} className={SELECT_CLASS} aria-label="Filter by priority">
        <option value="">Any priority</option>
        <option value="HIGH">High</option>
        <option value="MEDIUM">Medium</option>
        <option value="LOW">Low</option>
      </select>

      <select value={filter.due} onChange={set("due")} className={SELECT_CLASS} aria-label="Filter by due date">
        <option value="">Any due date</option>
        <option value="overdue">Overdue</option>
        <option value="week">Due in 7 days</option>
        <option value="none">No due date</option>
      </select>

      {isFilterActive(filter) && (
        <>
          <span className="font-mono text-xs text-slate-400">
            {shown} of {total}
          </span>
          <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => onChange(EMPTY_FILTER)}>
            <X className="mr-1 h-3.5 w-3.5" />
            Clear
          </Button>
        </>
      )}
    </div>
  );
}
