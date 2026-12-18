"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import api from "@/lib/api";
import { TIMER_EVENT, elapsedText } from "@/components/kanban/TimerControl";

// Small reminder in the top bar while a timer runs, so it is not forgotten. Click to open the task.
export default function RunningTimerChip() {
  const [timer, setTimer] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const load = () =>
      api
        .get("/timelogs/timer")
        .then(({ data }) => setTimer(data))
        .catch(() => {});
    load();
    window.addEventListener(TIMER_EVENT, load);
    return () => window.removeEventListener(TIMER_EVENT, load);
  }, []);

  useEffect(() => {
    if (!timer) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timer]);

  if (!timer) return null;

  return (
    <Link
      href={`/projects/${timer.task.projectId}?task=${timer.task.id}`}
      title={`Timer running on "${timer.task.title}"`}
      className="hidden items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300 sm:flex"
    >
      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
      <span className="max-w-32 truncate">{timer.task.title}</span>
      <span className="font-mono tabular-nums">{elapsedText(timer.startedAt, now)}</span>
    </Link>
  );
}
