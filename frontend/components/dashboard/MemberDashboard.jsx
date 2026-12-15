"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Clock, ListTodo, Paperclip, Calendar, CheckCircle2, LayoutDashboard, ShieldCheck, Users } from "lucide-react";

import { useFetch } from "@/lib/useFetch";
import { cn } from "@/lib/utils";
import { STATUS_META, EVIDENCE_STATUS_META } from "@/lib/ui";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import TeamsSection from "@/components/dashboard/TeamsSection";
import SkillsCard from "@/components/dashboard/SkillsCard";
import SecurityCard from "@/components/dashboard/SecurityCard";
import GithubCard from "@/components/dashboard/GithubCard";
import { SpatialCard } from "@/components/ui/spatial";
import { AnimatedNumber } from "@/components/charts/charts";
import WeekTrend from "@/components/dashboard/WeekTrend";

export default function MemberDashboard({ user }) {
  const router = useRouter();
  const summary = useFetch("/dashboard/my-summary");
  const teams = useFetch("/teams");

  const firstTeamId = teams.data?.[0]?.id;
  const s = summary.data;

  const hours = s?.hoursThisWeek ?? 0;
  const openTasksCount = s?.myOpenTasks?.length ?? 0;
  const evidenceCount = s?.myEvidenceCount ?? 0;

  return (
    <div className="grid gap-6">
      {/* ---- Metrics Row ---- */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SpatialCard tilt={4} className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-start justify-between">
              <span className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-500/25 bg-emerald-500/15 text-emerald-300 shadow-sm">
                <Clock className="h-4.5 w-4.5" />
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-400">
                This week
              </span>
            </div>
            <p className="mt-4 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Hours Logged
            </p>
            {summary.isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <div className="mt-1 flex items-baseline gap-1 text-white">
                <AnimatedNumber value={hours} decimals={Number.isInteger(hours) ? 0 : 2} className="text-3xl font-semibold tabular-nums" />
                <span className="text-sm text-slate-400">hours</span>
              </div>
            )}
          </div>
          <WeekTrend data={s?.trends?.hours} color="#34d399" label="Hours" />
        </SpatialCard>

        <SpatialCard tilt={4} className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-start justify-between">
              <span className="grid h-9 w-9 place-items-center rounded-xl border border-cyan-500/25 bg-cyan-500/15 text-cyan-300 shadow-sm">
                <ListTodo className="h-4.5 w-4.5" />
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 text-[10.5px] font-medium text-cyan-400">
                Assigned
              </span>
            </div>
            <p className="mt-4 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              My Open Tasks
            </p>
            {summary.isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <div className="mt-1 flex items-baseline gap-1 text-white">
                <AnimatedNumber value={openTasksCount} className="text-3xl font-semibold tabular-nums" />
                <span className="text-sm text-slate-400">active</span>
              </div>
            )}
          </div>
          <WeekTrend data={s?.trends?.openTasks} color="#38bdf8" label="New open tasks" />
        </SpatialCard>

        <SpatialCard tilt={4} className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-start justify-between">
              <span className="grid h-9 w-9 place-items-center rounded-xl border border-violet-500/25 bg-violet-500/15 text-violet-300 shadow-sm">
                <ShieldCheck className="h-4.5 w-4.5" />
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-[10.5px] font-medium text-violet-400">
                Review Gate
              </span>
            </div>
            <p className="mt-4 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Evidence Uploaded
            </p>
            {summary.isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <div className="mt-1 flex items-baseline gap-1 text-white">
                <AnimatedNumber value={evidenceCount} className="text-3xl font-semibold tabular-nums" />
                <span className="text-sm text-slate-400">files</span>
              </div>
            )}
          </div>
          <WeekTrend data={s?.trends?.evidence} color="#a78bfa" label="Uploads" />
        </SpatialCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ---- My open tasks ---- */}
        <div className="glass rounded-2xl p-5">
          <div className="mb-4 flex items-center gap-2">
            <ListTodo className="h-4 w-4 text-emerald-400" />
            <h2 className="font-semibold text-white">My Open Tasks</h2>
            {openTasksCount > 0 && (
              <span className="ml-auto rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-slate-300">
                {openTasksCount}
              </span>
            )}
          </div>
          {summary.isLoading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ) : summary.error ? (
            <ErrorState onRetry={summary.refetch} description={summary.error.message} />
          ) : !s?.myOpenTasks?.length ? (
            <EmptyState
              icon={CheckCircle2}
              title="You're all caught up"
              description="No open tasks are currently assigned to you."
              action={firstTeamId ? { label: "View team board", icon: LayoutDashboard, onClick: () => router.push(`/teams/${firstTeamId}`) } : undefined}
            />
          ) : (
            <div className="flex flex-col gap-2">
              {s.myOpenTasks.map((t) => {
                const meta = STATUS_META[t.status];
                return (
                  <Link
                    key={t.id}
                    href={`/projects/${t.project.id}`}
                    className="card-hover group rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 transition-all hover:border-emerald-500/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-white group-hover:text-emerald-300 transition-colors">
                        {t.title}
                      </span>
                      <Badge variant="outline" className={cn("shrink-0", meta.tint)}>
                        <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
                        {meta.label}
                      </Badge>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-400">
                      <span>{t.project.name}</span>
                      {t.dueDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-slate-500" />
                          {new Date(t.dueDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* ---- My recent evidence ---- */}
        <div className="glass rounded-2xl p-5">
          <div className="mb-4 flex items-center gap-2">
            <Paperclip className="h-4 w-4 text-emerald-400" />
            <h2 className="font-semibold text-white">My Recent Evidence</h2>
          </div>
          {summary.isLoading ? (
            <Skeleton className="h-16 w-full rounded-xl" />
          ) : summary.error ? (
            <ErrorState onRetry={summary.refetch} description={summary.error.message} />
          ) : !s?.myRecentEvidence?.length ? (
            <EmptyState
              icon={Paperclip}
              title="No evidence yet"
              description="Evidence you upload to your tasks will appear here for supervisors to review."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {s.myRecentEvidence.map((ev) => (
                <div key={ev.id} className="card-hover flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{ev.task.title}</p>
                    <p className="text-xs text-slate-400">
                      {new Date(ev.uploadedAt).toLocaleDateString()} · {ev.fileType}
                    </p>
                    {ev.rejectionReason && (
                      <p className="mt-1 break-words text-xs text-rose-300">Reason: {ev.rejectionReason}</p>
                    )}
                  </div>
                  <Badge variant="outline" className={cn("shrink-0", EVIDENCE_STATUS_META[ev.status])}>{ev.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ---- Skills & Security ---- */}
      <SkillsCard />
      <SecurityCard user={user} />
      <GithubCard user={user} />

      {/* ---- Teams ---- */}
      <TeamsSection canCreate={false} />
    </div>
  );
}
