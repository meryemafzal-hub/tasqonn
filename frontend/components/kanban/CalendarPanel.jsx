"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { STATUS_META } from "@/lib/ui";
import { Button } from "@/components/ui/button";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// "2026-03-10" in the user's own time zone (so a task lands on the day the user sees).
function dayKey(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// The days shown for a month: whole weeks, Monday first, including the edges of the
// previous and next month.
function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const start = new Date(year, month, 1 - offset);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

// Read-only month view of the board's tasks by due date. Click a task to open it.
export default function CalendarPanel({ tasks, onTaskClick }) {
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });

  const byDay = {};
  for (const t of tasks) {
    if (!t.dueDate) continue;
    (byDay[dayKey(t.dueDate)] ||= []).push(t);
  }
  const undated = tasks.filter((t) => !t.dueDate).length;

  const move = (delta) =>
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const title = new Date(cursor.year, cursor.month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const todayKey = dayKey(today);

  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="ghost" onClick={() => move(-1)} aria-label="Previous month">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="w-40 text-center font-semibold text-white">{title}</h2>
          <Button size="icon" variant="ghost" onClick={() => move(1)} aria-label="Next month">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setCursor({ year: today.getFullYear(), month: today.getMonth() })}>
            Today
          </Button>
        </div>
        <p className="text-xs text-slate-400">
          {undated} task{undated === 1 ? "" : "s"} without a due date {undated === 1 ? "is" : "are"} not shown.
        </p>
      </div>

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10">
        {WEEKDAYS.map((d) => (
          <div key={d} className="bg-[#0c1018] px-2 py-1.5 text-center text-[11px] font-medium uppercase text-slate-400">
            {d}
          </div>
        ))}
        {monthGrid(cursor.year, cursor.month).map((date) => {
          const key = dayKey(date);
          const inMonth = date.getMonth() === cursor.month;
          const dayTasks = byDay[key] || [];
          return (
            <div key={key} className={cn("min-h-24 bg-[#0c1018] p-1.5", !inMonth && "opacity-40")}>
              <div
                className={cn(
                  "mb-1 flex h-5 w-5 items-center justify-center rounded-full text-[11px] text-slate-400",
                  key === todayKey && "bg-emerald-500 font-semibold text-white"
                )}
              >
                {date.getDate()}
              </div>
              <div className="flex flex-col gap-1">
                {dayTasks.map((t) => {
                  const overdue = t.status !== "DONE" && key < todayKey;
                  return (
                    <button
                      key={t.id}
                      onClick={() => onTaskClick?.(t)}
                      title={`${t.title} · ${STATUS_META[t.status].label}${overdue ? " · overdue" : ""}`}
                      className={cn(
                        "flex items-center gap-1 truncate rounded-md border px-1.5 py-0.5 text-left text-[11px]",
                        overdue ? "border-rose-500/30 bg-rose-500/10 text-rose-200" : "border-white/10 bg-white/[0.04] text-slate-200",
                        t.status === "DONE" && "line-through opacity-60"
                      )}
                    >
                      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", STATUS_META[t.status].dot)} />
                      <span className="truncate">{t.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
