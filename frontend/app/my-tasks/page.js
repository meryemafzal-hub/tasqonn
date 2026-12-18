"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ListTodo } from "lucide-react";

import AppShell from "@/components/shell/AppShell";
import { isAuthenticated } from "@/lib/auth";
import { useFetch } from "@/lib/useFetch";
import { cn } from "@/lib/utils";
import { STATUS_META, PRIORITY_META, DUE_GROUPS, dueGroup } from "@/lib/ui";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";

// Every task assigned to me, across all my teams, grouped by when it is due.
export default function MyTasksPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [scope, setScope] = useState("open"); // "open" or "all"

  useEffect(() => {
    if (!isAuthenticated()) {
      router.replace("/login");
      return;
    }
    setReady(true);
  }, [router]);

  const { data: tasks, isLoading, error, refetch } = useFetch(`/tasks/mine?scope=${scope}`, { enabled: ready });

  if (!ready) return null;

  // A finished task is not "overdue", so DONE tasks get their own group at the end.
  const groupOf = (t) => (t.status === "DONE" ? "Done" : dueGroup(t.dueDate));
  const groups = [...DUE_GROUPS, "Done"]
    .map((name) => ({ name, tasks: (tasks || []).filter((t) => groupOf(t) === name) }))
    .filter((g) => g.tasks.length > 0);

  return (
    <AppShell breadcrumb={[{ label: "My Tasks" }]}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Tasks</h1>
          <p className="mt-1 text-sm text-muted-foreground">Everything assigned to you, from every team.</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant={scope === "open" ? "default" : "ghost"} onClick={() => setScope("open")}>
            Open
          </Button>
          <Button size="sm" variant={scope === "all" ? "default" : "ghost"} onClick={() => setScope("all")}>
            Include done
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <div className="glass rounded-2xl">
          <ErrorState title="Couldn't load your tasks" description={error.message} onRetry={refetch} />
        </div>
      ) : groups.length === 0 ? (
        <div className="glass rounded-2xl">
          <EmptyState icon={ListTodo} title="Nothing assigned to you" description="Tasks your supervisors assign to you will show up here." />
        </div>
      ) : (
        <div className="grid gap-6">
          {groups.map((group) => (
            <section key={group.name}>
              <h2
                className={cn(
                  "mb-2 text-[11px] font-semibold uppercase tracking-wider",
                  group.name === "Overdue" ? "text-rose-300" : "text-muted-foreground"
                )}
              >
                {group.name} · {group.tasks.length}
              </h2>
              <ul className="grid gap-2">
                {group.tasks.map((t) => (
                  <li key={t.id}>
                    <TaskRow task={t} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </AppShell>
  );
}

function TaskRow({ task }) {
  const status = STATUS_META[task.status];
  const priority = PRIORITY_META[task.priority];
  return (
    // ?task= opens the task dialog on the board (same link the notifications use).
    <Link
      href={`/projects/${task.project.id}?task=${task.id}`}
      className="glass flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 transition-colors hover:bg-white/[0.04]"
    >
      <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs", status.tint)}>
        <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} />
        {status.label}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{task.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          {task.project.team.name} · {task.project.name} · #{task.id}
        </p>
      </div>
      {task.unresolvedAnomalyCount > 0 && (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-xs text-rose-300">
          <AlertTriangle className="h-3 w-3" />
          {task.unresolvedAnomalyCount} flag{task.unresolvedAnomalyCount > 1 ? "s" : ""}
        </span>
      )}
      <span className={cn("inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs", priority.tint)}>
        {priority.label}
      </span>
      <span className="w-24 text-right font-mono text-xs text-muted-foreground">
        {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "—"}
      </span>
    </Link>
  );
}
