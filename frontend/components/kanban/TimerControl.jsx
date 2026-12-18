"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Play, Square, Trash2, Loader2 } from "lucide-react";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Other parts of the page (the top-bar chip) listen for this to refresh.
export const TIMER_EVENT = "timer:changed";

export function announceTimerChange() {
  window.dispatchEvent(new CustomEvent(TIMER_EVENT));
}

// "01:05:09" from a start time.
export function elapsedText(startedAt, now) {
  const total = Math.max(0, Math.floor((now - new Date(startedAt)) / 1000));
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

// Start/stop timer for one task. Timed hours are measured, so they count as stronger
// evidence of time spent than hours typed in by hand.
export default function TimerControl({ taskId, taskStatus, onChanged }) {
  const [timer, setTimer] = useState(undefined); // undefined = loading, null = none running
  const [now, setNow] = useState(() => Date.now());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = () =>
      api
        .get("/timelogs/timer")
        .then(({ data }) => setTimer(data))
        .catch(() => setTimer(null));
    load();
    window.addEventListener(TIMER_EVENT, load);
    return () => window.removeEventListener(TIMER_EVENT, load);
  }, []);

  // Tick once a second only while a timer is running.
  useEffect(() => {
    if (!timer) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timer]);

  async function run(action) {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Timer action failed.");
    } finally {
      setBusy(false);
      announceTimerChange();
    }
  }

  const start = () =>
    run(async () => {
      await api.post("/timelogs/timer/start", { taskId });
      toast.success("Timer started.");
      onChanged?.(); // an automation rule may have moved the card to In Progress
    });

  const stop = () =>
    run(async () => {
      const { data } = await api.post("/timelogs/timer/stop", { note });
      if (data.logged) {
        toast.success(`Logged ${data.log.hours}h from the timer.`);
        setNote("");
        onChanged?.();
      } else {
        toast.message(data.message);
      }
    });

  const discard = () =>
    run(async () => {
      await api.delete("/timelogs/timer");
      toast.message("Timer discarded. Nothing was logged.");
    });

  if (timer === undefined) return null;

  if (timer && timer.taskId === taskId) {
    return (
      <div className="grid gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            Timer running
          </span>
          <span className="font-mono text-lg tabular-nums text-white">{elapsedText(timer.startedAt, now)}</span>
        </div>
        <div className="flex items-center gap-2">
          <Input
            placeholder="What are you working on? (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="h-8 flex-1 text-xs"
          />
          <Button size="sm" disabled={busy} onClick={stop}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Square className="h-3.5 w-3.5" />}
            Stop &amp; log
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={discard} aria-label="Discard timer">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    );
  }

  if (timer) {
    return (
      <p className="rounded-xl border border-border/60 p-3 text-xs text-muted-foreground">
        Your timer is running on &ldquo;{timer.task.title}&rdquo;. Stop it there before timing this task.
      </p>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-border/60 p-3">
      <span className="text-xs text-muted-foreground">
        {taskStatus === "DONE" ? "This task is done, so it can't be timed." : "Time your work instead of typing hours in."}
      </span>
      <Button size="sm" variant="outline" disabled={busy || taskStatus === "DONE"} onClick={start}>
        <Play className="h-3.5 w-3.5" />
        Start timer
      </Button>
    </div>
  );
}
