"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  FolderKanban,
  ListChecks,
  Loader,
  AlertTriangle,
  Activity,
  Clock,
  Check,
  ShieldCheck,
} from "lucide-react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

import api from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useFetch } from "@/lib/useFetch";
import { cn } from "@/lib/utils";
import { hoursColor, SEVERITY_META } from "@/lib/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import DashboardStatsSkeleton from "@/components/skeletons/DashboardStatsSkeleton";
import HoursChartSkeleton from "@/components/skeletons/HoursChartSkeleton";
import AnomaliesPanelSkeleton from "@/components/skeletons/AnomaliesPanelSkeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { io as createSocket } from "socket.io-client";
import TeamsSection from "@/components/dashboard/TeamsSection";
import SkillsCard from "@/components/dashboard/SkillsCard";
import SecurityCard from "@/components/dashboard/SecurityCard";
import GithubCard from "@/components/dashboard/GithubCard";
import { SpatialCard } from "@/components/ui/spatial";
import { AnimatedNumber } from "@/components/charts/charts";
import WeekTrend from "@/components/dashboard/WeekTrend";

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const rise = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
};

export default function SupervisorDashboard({ user }) {
  const stats = useFetch("/dashboard/stats");
  const activity = useFetch("/dashboard/activity");
  const anomaliesFetch = useFetch("/anomalies?resolved=false");

  // Local mirror of anomalies so we can optimistically remove on resolve.
  const [anomalies, setAnomalies] = useState(null);
  const [liveEvents, setLiveEvents] = useState([]);
  useEffect(() => {
    if (anomaliesFetch.data) setAnomalies(anomaliesFetch.data);
  }, [anomaliesFetch.data]);

  useEffect(() => {
    if (activity.data) setLiveEvents(activity.data);
  }, [activity.data]);

  useEffect(() => {
    const baseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001/api").replace(/\/api\/?$/, "");
    const socket = createSocket(baseUrl, { auth: { token: getToken() } });
    socket.on("activity:new", (ev) => {
      setLiveEvents((prev) => [ev, ...prev.filter((p) => p.id !== ev.id)].slice(0, 15));
    });
    return () => socket.disconnect();
  }, []);

  async function handleScanIdle() {
    try {
      const { data } = await api.post("/anomalies/scan-idle");
      toast.success(`Idle scan complete (${data.flaggedCount} flagged).`);
      anomaliesFetch.refetch();
      stats.refetch();
    } catch {
      toast.error("Failed to run idle scan.");
    }
  }

  // resolution: "TRUE_POSITIVE" (real issue) or "FALSE_POSITIVE" (false alarm).
  async function handleResolve(id, resolution) {
    const previous = anomalies;
    setAnomalies((a) => a.filter((x) => x.id !== id)); // optimistic
    try {
      await api.patch(`/anomalies/${id}/resolve`, { resolution });
      toast.success(resolution === "TRUE_POSITIVE" ? "Closed as a real issue." : "Closed as a false alarm.");
      stats.refetch(); // refresh the unresolved-count card
    } catch (err) {
      setAnomalies(previous); // revert
      toast.error(err?.response?.data?.error || "Couldn't resolve anomaly.");
    }
  }

  return (
    <div className="grid gap-6">
      {/* ---- Stats ---- */}
      {stats.isLoading ? (
        <DashboardStatsSkeleton />
      ) : stats.error ? (
        <div className="glass rounded-2xl">
          <ErrorState onRetry={stats.refetch} description={stats.error.message} />
        </div>
      ) : (
        <StatsRow loading={false} stats={stats.data} />
      )}

      {/* ---- Chart + Anomalies ---- */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <HoursChart />
        </div>

        {anomaliesFetch.isLoading ? (
          <AnomaliesPanelSkeleton />
        ) : anomaliesFetch.error ? (
          <div className="glass rounded-2xl">
            <ErrorState onRetry={anomaliesFetch.refetch} description={anomaliesFetch.error.message} />
          </div>
        ) : (
          <AnomaliesPanel userId={user.id} anomalies={anomalies || []} onResolve={handleResolve} onScanIdle={handleScanIdle} />
        )}
      </div>

      {/* ---- Recent Activity ---- */}
      <ActivityPanel state={activity} items={liveEvents} />

      {/* ---- Skills & Security ---- */}
      <SkillsCard />
      <SecurityCard user={user} />
      <GithubCard user={user} />

      {/* ---- Teams ---- */}
      <TeamsSection canCreate={["SUPERVISOR", "ADMIN"].includes(user.role)} />
    </div>
  );
}

// ---------- Stats ----------
function StatsRow({ stats }) {
  const trends = stats.trends || {};
  const cards = [
    { label: "Total Projects", value: stats.projectCount ?? 0, icon: FolderKanban, trend: trends.projects, trendLabel: "New projects", color: "#34d399" },
    { label: "Total Tasks", value: stats.taskCount ?? 0, icon: ListChecks, trend: trends.tasks, trendLabel: "New tasks", color: "#38bdf8" },
    { label: "In Progress", value: stats.inProgressCount ?? 0, icon: Loader, trend: trends.started, trendLabel: "Tasks started", color: "#fbbf24" },
    { label: "Active Anomalies", value: stats.unresolvedAnomalyCount ?? 0, icon: AlertTriangle, alert: true, trend: trends.anomalies, trendLabel: "Flags raised", color: "#fb7185" },
  ];
  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {cards.map((c) => (
        <motion.div key={c.label} variants={rise} className="h-full">
          <SpatialCard tilt={4} className="flex h-full flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between">
                <span className={cn("grid h-9 w-9 place-items-center rounded-xl text-white shadow-sm", c.alert ? "bg-rose-500/20 text-rose-300 border border-rose-500/30" : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/25")}>
                  <c.icon className="h-4.5 w-4.5" />
                </span>
                <span
                  title="In the last 7 days"
                  className={cn("rounded-full border px-2 py-0.5 text-[10.5px] font-medium", c.alert ? "border-rose-500/25 bg-rose-500/10 text-rose-400" : "border-emerald-500/25 bg-emerald-500/10 text-emerald-400")}
                >
                  +{(c.trend || []).reduce((sum, n) => sum + n, 0)} this week
                </span>
              </div>
              <p className="mt-4 text-[11px] font-mono uppercase tracking-wider text-slate-400">{c.label}</p>
              <div className="mt-1">
                <AnimatedNumber value={c.value} className="text-3xl font-semibold tabular-nums text-white" />
              </div>
            </div>
            <WeekTrend data={c.trend} color={c.color} label={c.trendLabel} />
          </SpatialCard>
        </motion.div>
      ))}
    </motion.div>
  );
}

// ---------- Custom chart tooltip ----------
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-strong rounded-lg px-3 py-2 text-xs">
      <p className="font-medium">{label}</p>
      <p className="tabular-nums text-muted-foreground">{payload[0].value}h logged</p>
    </div>
  );
}

function ChartBars() {
  const heights = ["45%", "70%", "35%", "85%", "55%", "60%"];
  return (
    <div className="flex h-[280px] items-end gap-3 border-b border-border/60 px-2">
      {heights.map((h, i) => (
        <div key={i} className="flex flex-1 items-end">
          <Skeleton className="w-full rounded-t-md" style={{ height: h }} />
        </div>
      ))}
    </div>
  );
}

// ---------- Hours per member bar chart ----------
function HoursChart() {
  const [projects, setProjects] = useState(null); // null = loading
  const [projectsError, setProjectsError] = useState(false);
  const [projectId, setProjectId] = useState(null);

  async function loadProjects() {
    setProjectsError(false);
    try {
      const { data: teams } = await api.get("/teams");
      const lists = await Promise.all(
        teams.map((t) => api.get(`/projects?teamId=${t.id}`).then((r) => r.data))
      );
      const all = lists.flat();
      setProjects(all);
      if (all.length > 0) setProjectId((cur) => cur ?? String(all[0].id));
    } catch {
      setProjectsError(true);
    }
  }

  useEffect(() => {
    loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const summary = useFetch(
    projectId ? `/timelogs/summary?projectId=${projectId}` : null,
    { enabled: !!projectId }
  );

  // Initial projects load / error / no projects.
  if (projects === null && !projectsError) return <HoursChartSkeleton />;
  if (projectsError) {
    return (
      <div className="glass h-full rounded-2xl p-5">
        <ErrorState onRetry={loadProjects} description="Couldn't load your projects." />
      </div>
    );
  }
  if (projects.length === 0) {
    return (
      <div className="glass flex h-full flex-col rounded-2xl p-5">
        <h2 className="font-semibold">Hours Logged Per Member</h2>
        <EmptyState icon={Clock} title="No projects yet" description="Create a project to start tracking hours logged per member." />
      </div>
    );
  }

  return (
    <div className="glass flex h-full flex-col rounded-2xl p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Hours Logged Per Member</h2>
          <p className="text-xs text-muted-foreground">Effort distribution this project</p>
        </div>
        {projectId && (
          <Select value={projectId} onValueChange={setProjectId} items={Object.fromEntries(projects.map((p) => [String(p.id), p.name]))}>
            <SelectTrigger size="sm" className="w-44 text-xs">
              <SelectValue placeholder="Select project" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {summary.isLoading ? (
        <ChartBars />
      ) : summary.error ? (
        <ErrorState onRetry={summary.refetch} description={summary.error.message} />
      ) : !summary.data || summary.data.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No hours logged yet"
          description="Time logs will appear here once team members start logging work against tasks in this project."
        />
      ) : (
        <>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={summary.data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" strokeOpacity={0.4} />
              <XAxis dataKey="userName" tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} axisLine={{ stroke: "var(--border)" }} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: "var(--foreground)", fillOpacity: 0.04 }} content={<ChartTooltip />} />
              <Bar dataKey="totalHours" radius={[6, 6, 0, 0]} isAnimationActive={false} maxBarSize={64}>
                {summary.data.map((entry) => (
                  <Cell key={entry.userId} fill={hoursColor(entry.totalHours)} className="transition-all hover:brightness-110" />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-3 flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
            <Legend color="bg-emerald-400" label="< 30h" />
            <Legend color="bg-amber-400" label="30–45h" />
            <Legend color="bg-rose-400" label="> 45h" />
          </div>
        </>
      )}
    </div>
  );
}

function Legend({ color, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("h-2 w-2 rounded-full", color)} />
      {label}
    </span>
  );
}

// ---------- Pulse dot ----------
function PulseDot({ className }) {
  return (
    <motion.span
      animate={{ scale: [1, 1.3, 1], opacity: [1, 0.6, 1] }}
      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      className={cn("h-2 w-2 rounded-full bg-danger", className)}
    />
  );
}

// ---------- Active anomalies panel ----------
function AnomaliesPanel({ userId, anomalies, onResolve, onScanIdle }) {
  const [resolvedIds, setResolvedIds] = useState([]);

  function resolve(id, resolution) {
    setResolvedIds((r) => [...r, id]);
    setTimeout(async () => {
      await onResolve(id, resolution);
      // If saving failed the flag comes back, so its buttons must work again.
      setResolvedIds((r) => r.filter((x) => x !== id));
    }, 400);
  }

  return (
    <div className="glass flex h-full min-w-0 flex-col rounded-2xl p-5">
      <div className="mb-4 flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-danger" />
        <h2 className="font-semibold">Active Anomalies</h2>
        {anomalies.length > 0 && <Badge className="bg-danger/10 text-danger">{anomalies.length}</Badge>}
        {onScanIdle && (
          <Button size="sm" variant="outline" className="ml-auto h-7 text-xs" onClick={onScanIdle}>
            Scan Idle
          </Button>
        )}
      </div>

      {anomalies.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="All clear"
          description="No unresolved anomalies across your teams."
        />
      ) : (
        <div className="flex flex-col gap-2.5">
          {anomalies.map((a) => {
            const done = resolvedIds.includes(a.id);
            return (
              <div key={a.id} className="min-w-0 rounded-xl border border-danger/20 bg-danger/[0.06] p-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <PulseDot className="mt-1.5" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.task.title}</p>
                    <p className="text-xs text-muted-foreground">{a.task.project.name}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{a.message}</p>
                    {a.appealText && (
                      <p className="mt-2 break-words rounded-lg border border-amber-500/25 bg-amber-500/10 p-2 text-xs text-amber-200">
                        <span className="font-medium">Member&apos;s appeal:</span> {a.appealText}
                      </p>
                    )}
                  </div>
                  <Badge variant="outline" className={cn("shrink-0", SEVERITY_META[a.severity])}>{a.severity}</Badge>
                </div>
                <div className="mt-2 flex items-center justify-between pl-4.5">
                  <span className="text-[11px] text-muted-foreground">{new Date(a.detectedAt).toLocaleDateString()}</span>
                  {done ? (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="inline-flex h-7 items-center gap-1 text-xs text-emerald-400">
                      <Check className="h-3.5 w-3.5" /> Resolved
                    </motion.span>
                  ) : a.task.assignedToId === userId ? (
                    <span className="text-right text-[11px] text-muted-foreground">Your task: someone else must review it</span>
                  ) : (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => resolve(a.id, "TRUE_POSITIVE")}>Real issue</Button>
                      <Button size="sm" variant="ghost" onClick={() => resolve(a.id, "FALSE_POSITIVE")}>False alarm</Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------- Recent activity ----------
function ActivityPanel({ state, items }) {
  const list = items?.length ? items : state.data || [];
  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-4 flex items-center gap-2">
        <Activity className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-semibold">Recent Activity</h2>
        <span className="ml-auto rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
          Live
        </span>
      </div>
      {state.isLoading && list.length === 0 ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-8 w-full rounded-lg" />)}
        </div>
      ) : state.error && list.length === 0 ? (
        <ErrorState onRetry={state.refetch} description={state.error.message} />
      ) : list.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">No recent activity yet.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {list.map((ev) => (
            <li key={ev.id} className="flex min-w-0 items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-foreground/[0.03]">
              <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 truncate">
                <span className="font-medium">{ev.actorName}</span>{" "}
                <span className="text-muted-foreground">{ev.action}</span>{" "}
                <span className="text-muted-foreground">— {ev.title}</span>
              </span>
              <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{new Date(ev.createdAt).toLocaleDateString()}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
