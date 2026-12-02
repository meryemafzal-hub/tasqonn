"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowUpRight, BarChart3, CalendarCheck, Check, CheckCircle2, Download, FileImage, FileText, GitPullRequest, Lock, MonitorPlay, ShieldCheck, Sparkles, TrendingUp, UserCheck, } from "lucide-react";
import { SectionHeading, Reveal } from "@/components/ui/reveal";
import { SpatialCard } from "@/components/ui/spatial";
import { cn } from "@/lib/utils";
const tabs = [
    {
        id: "evidence",
        label: "Evidence Gateways",
        icon: Lock,
        tagline: "No proof. No done.",
        body: "Tasks unlock completion only when verifiable artifacts are attached — GitHub commits, screenshots, documents, or a demo screen recording. The evidence is timestamped, attributed, and stored with the task.",
        points: ["Commit + PR linking", "Screenshot & file drops", "Screen recording capture"],
    },
    {
        id: "anomaly",
        label: "Anomaly Engine",
        icon: AlertTriangle,
        tagline: "Freeloaders, surfaced early.",
        body: "Our detector watches the signals humans miss: completions without evidence, tasks closed in suspiciously short windows, last-minute bulk updates, and workload skew across members.",
        points: ["Empty-proof completions", "Suspicious timestamp clusters", "Workload skew thresholds"],
    },
    {
        id: "analytics",
        label: "Workload & Time Analytics",
        icon: BarChart3,
        tagline: "See the 80/10/10 split.",
        body: "Interactive heatmaps and logged-hour charts show exactly how the sprint was distributed. Managers intervene during week 4 — not after the quarter closes.",
        points: ["Per-member hour charts", "Weekly activity heatmap", "Share-of-contribution ledger"],
    },
    {
        id: "reports",
        label: "Audit-Ready Reports",
        icon: FileText,
        tagline: "Reviews, with receipts.",
        body: "Generate a transparent contribution report for leadership, clients, or auditors: tasks, evidence, approvals, logged hours, and anomaly history for each member in a single export.",
        points: ["Per-member proof trail", "Manager sign-off log", "PDF / CSV export"],
    },
];
export function Features() {
    const [active, setActive] = useState("evidence");
    const activeTab = tabs.find((tab) => tab.id === active) ?? tabs[0];
    return (<section id="features" className="relative scroll-mt-24 py-20 sm:py-24 lg:py-28">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      </div>

      <div className="container-page">
        <SectionHeading eyebrow="feature deep-dive" title={<>
              Four systems that make group work <span className="text-gradient">provable.</span>
            </>} description="TasqOn is not a reskinned kanban board. It is an evidence engine with a manager approval loop, anomaly detection, and review-grade analytics layered on top."/>

        <div id="evidence-engine" className="mt-12 grid gap-6 scroll-mt-28 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
          <div>
            <div className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-2 lg:overflow-visible lg:pb-0">
              {tabs.map((tab) => {
            const isActive = tab.id === active;
            return (<button key={tab.id} type="button" onClick={() => setActive(tab.id)} aria-pressed={isActive} className={cn("group relative flex min-w-[220px] items-start gap-3 rounded-xl border p-3.5 text-left transition-all duration-300 lg:min-w-0 lg:p-4", isActive
                    ? "border-emerald-400/30 bg-emerald-400/[0.06]"
                    : "border-white/[0.07] bg-white/[0.015] hover:border-white/15 hover:bg-white/[0.035]")}>
                    {isActive && (<motion.span layoutId="feature-tab-indicator" className="absolute left-0 top-3 bottom-3 w-[2px] rounded-full bg-emerald-600" transition={{ type: "spring", stiffness: 380, damping: 30 }}/>)}
                    <span className={cn("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border transition-colors", isActive
                    ? "border-emerald-400/30 bg-emerald-400/15 text-emerald-300"
                    : "border-white/8 bg-white/[0.03] text-slate-400 group-hover:text-slate-200")}>
                      <tab.icon className="h-4 w-4"/>
                    </span>
                    <span className="min-w-0">
                      <span className={cn("block text-[13.5px] font-semibold transition-colors", isActive ? "text-white" : "text-slate-300")}>
                        {tab.label}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-[0.13em] text-slate-500">
                        {tab.tagline}
                      </span>
                    </span>
                  </button>);
        })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={activeTab.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28 }} className="mt-5">
                <p className="text-[13.5px] leading-relaxed text-slate-400">{activeTab.body}</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {activeTab.points.map((point) => (<li key={point} className="flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300">
                      <Check className="h-2.5 w-2.5 text-emerald-400"/>
                      {point}
                    </li>))}
                </ul>
              </motion.div>
            </AnimatePresence>
          </div>

          <Reveal className="relative">
            <SpatialCard tilt={3} className="overflow-hidden p-4 sm:p-5">
              <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"/>
              <div className="mb-4 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
                  <Sparkles className="h-3 w-3 text-emerald-400/80"/>
                  {activeTab.label}
                </span>
                <span className="rounded-md border border-emerald-400/20 bg-emerald-400/[0.08] px-2 py-0.5 font-mono text-[9px] text-emerald-300">
                  live module
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div key={active} initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
                  {active === "evidence" && <EvidencePanel />}
                  {active === "anomaly" && <AnomalyPanel />}
                  {active === "analytics" && <AnalyticsPanel />}
                  {active === "reports" && <ReportPanel />}
                </motion.div>
              </AnimatePresence>
            </SpatialCard>
          </Reveal>
        </div>
      </div>
    </section>);
}
function EvidencePanel() {
    return (<div className="space-y-3">
      <div className="relative overflow-hidden rounded-xl border border-dashed border-emerald-400/35 bg-emerald-400/[0.04] p-5 text-center">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"/>
        <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
          <Download className="h-4.5 w-4.5"/>
        </span>
        <p className="mt-2.5 text-[13px] font-semibold text-white">Attach evidence of work</p>
        <p className="mt-0.5 text-[11px] text-slate-400">
          Commit, screenshot, document, or a 60s screen recording
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {[
            { icon: GitPullRequest, label: "PR #41" },
            { icon: FileImage, label: "dashboard.png" },
            { icon: MonitorPlay, label: "demo.mp4" },
        ].map((item) => (<span key={item.label} className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0b1420] px-2 py-1 text-[10.5px] text-slate-300">
              <item.icon className="h-3 w-3 text-cyan-300"/>
              {item.label}
            </span>))}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {[
            { icon: GitPullRequest, title: "Code proof", meta: "github.com/…/pull/41", status: "linked" },
            { icon: FileImage, title: "Screenshots", meta: "3 files · 2.1 MB", status: "attached" },
            { icon: FileText, title: "Test report", meta: "auth-suite.xml", status: "attached" },
        ].map((item) => (<div key={item.title} className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-2.5">
            <div className="flex items-center justify-between">
              <item.icon className="h-3.5 w-3.5 text-emerald-300"/>
              <CheckCircle2 className="h-3 w-3 text-emerald-400"/>
            </div>
            <p className="mt-2 text-[11.5px] font-medium text-slate-200">{item.title}</p>
            <p className="truncate font-mono text-[9px] text-slate-500">{item.meta}</p>
          </div>))}
      </div>

      <div className="flex items-center justify-between rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3 py-2.5">
        <span className="flex items-center gap-1.5 text-[11.5px] text-amber-200">
          <Lock className="h-3.5 w-3.5"/> Completion locked until a manager approves
        </span>
        <span className="hidden font-mono text-[9px] uppercase tracking-wider text-amber-300/70 sm:block">
          gate on
        </span>
      </div>
    </div>);
}
function AnomalyPanel() {
    const alerts = [
        {
            title: "Marked done without evidence",
            detail: "Task · Auth flow + session tests · dropped from Done by gate",
            severity: "High",
            tone: "rose",
            time: "just now",
        },
        {
            title: "Suspicious timestamp cluster",
            detail: "7 tasks closed within 64 seconds at 02:41",
            severity: "Medium",
            tone: "amber",
            time: "18m",
        },
        {
            title: "Zero hours logged this sprint",
            detail: "Member · Sami J. · 0h across 5 assigned tasks",
            severity: "Review",
            tone: "violet",
            time: "1h",
        },
    ];
    return (<div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
        <div>
          <p className="text-[12.5px] font-semibold text-white">Anomaly detector</p>
          <p className="font-mono text-[9.5px] uppercase tracking-wider text-slate-500">
            scanning 24 tasks · 4 members
          </p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full border border-rose-400/25 bg-rose-400/10 px-2 py-1 text-[10px] text-rose-200">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400"/>
          3 flagged
        </span>
      </div>

      {alerts.map((alert, index) => (<motion.div key={alert.title} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 * index, duration: 0.35 }} className={cn("rounded-xl border px-3 py-2.5", alert.tone === "rose"
                ? "border-rose-400/25 bg-rose-400/[0.06]"
                : alert.tone === "amber"
                    ? "border-amber-400/25 bg-amber-400/[0.06]"
                    : "border-violet-400/25 bg-violet-400/[0.06]")}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-[12px] font-semibold text-white">{alert.title}</p>
            <span className="shrink-0 font-mono text-[9px] text-slate-500">{alert.time}</span>
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{alert.detail}</p>
          <div className="mt-2 flex items-center gap-2">
            <span className={cn("rounded px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-wider", alert.tone === "rose"
                ? "bg-rose-400/15 text-rose-200"
                : alert.tone === "amber"
                    ? "bg-amber-400/15 text-amber-200"
                    : "bg-violet-400/15 text-violet-200")}>
              {alert.severity} severity
            </span>
            <span className="text-[10px] text-slate-500">→ auto-notified manager</span>
          </div>
        </motion.div>))}
    </div>);
}
function AnalyticsPanel() {
    const heat = [3, 6, 2, 8, 5, 1, 0, 4, 9, 7, 3, 6, 8, 2, 1, 5, 7, 4, 9, 6, 2, 0, 3, 8, 5, 7, 4, 1];
    const members = [
        { name: "Aisha R.", hours: 35, share: 41, tone: "bg-emerald-600" },
        { name: "Meera K.", hours: 26, share: 31, tone: "bg-cyan-300" },
        { name: "Sami J.", hours: 16, share: 19, tone: "bg-violet-400" },
        { name: "Noor H.", hours: 7, share: 9, tone: "bg-amber-300" },
    ];
    return (<div className="space-y-3">
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[12px] font-semibold text-white">Weekly activity heatmap</p>
          <span className="flex items-center gap-1 font-mono text-[9px] text-emerald-300">
            <TrendingUp className="h-3 w-3"/> +35h this sprint
          </span>
        </div>
        <div className="grid grid-cols-14 gap-[3px]">
          {heat.map((value, index) => (<motion.span key={index} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: index * 0.012, duration: 0.25 }} className="aspect-square rounded-[3px]" style={{
                backgroundColor: value === 0
                    ? "rgba(148,163,184,0.08)"
                    : `rgba(52,211,153,${0.14 + (value / 9) * 0.72})`,
            }}/>))}
        </div>
        <p className="mt-2 font-mono text-[9px] uppercase tracking-wider text-slate-500">
          mon · tue · wed · thu · fri · sat · sun
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {members.map((member, index) => (<div key={member.name} className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-medium text-slate-200">{member.name}</span>
              <span className="font-mono text-[9.5px] text-slate-500">{member.hours}h</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div initial={{ width: 0 }} animate={{ width: `${member.share * 2}%` }} transition={{ duration: 0.8, delay: 0.15 + index * 0.08 }} className={cn("h-full rounded-full", member.tone)}/>
            </div>
          </div>))}
      </div>

      <div className="flex items-center justify-between rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-2">
        <span className="flex items-center gap-1.5 text-[11px] text-emerald-200">
          <UserCheck className="h-3.5 w-3.5"/> Balance improved 22% after reassignment
        </span>
        <span className="font-mono text-[9px] text-emerald-300/70">wk 5</span>
      </div>
    </div>);
}
function ReportPanel() {
    const rows = [
        { name: "Aisha R.", tasks: 14, hours: 35, evidence: 14, verdict: "Verified" },
        { name: "Meera K.", tasks: 11, hours: 26, evidence: 11, verdict: "Verified" },
        { name: "Sami J.", tasks: 5, hours: 16, evidence: 4, verdict: "1 flagged" },
        { name: "Noor H.", tasks: 3, hours: 7, evidence: 2, verdict: "1 flagged" },
    ];
    return (<div className="space-y-3">
      <div className="rounded-xl border border-white/10 bg-[#0a1018] p-3.5">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-emerald-300">
              team contribution report
            </p>
            <p className="mt-1 text-[13px] font-semibold text-white">Atlas Platform · Sprint 4</p>
            <p className="text-[10.5px] text-slate-500">Manager: Farah Rahman · 16 May 2026</p>
          </div>
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
            <FileText className="h-4 w-4"/>
          </span>
        </div>

        <div className="mt-3 overflow-hidden rounded-lg border border-white/[0.07]">
          <div className="grid grid-cols-[1.4fr_0.7fr_0.7fr_0.7fr_1fr] gap-1 bg-white/[0.04] px-2.5 py-1.5 font-mono text-[8.5px] uppercase tracking-wider text-slate-400">
            <span>member</span>
            <span>tasks</span>
            <span>hours</span>
            <span>proof</span>
            <span>verdict</span>
          </div>
          {rows.map((row) => (<div key={row.name} className="grid grid-cols-[1.4fr_0.7fr_0.7fr_0.7fr_1fr] gap-1 border-t border-white/[0.05] px-2.5 py-1.5 text-[10.5px] text-slate-300">
              <span className="truncate font-medium">{row.name}</span>
              <span className="font-mono text-slate-400">{row.tasks}</span>
              <span className="font-mono text-slate-400">{row.hours}h</span>
              <span className="font-mono text-slate-400">{row.evidence}</span>
              <span className={cn("truncate font-mono text-[9px]", row.verdict === "Verified" ? "text-emerald-300" : "text-amber-300")}>
                {row.verdict}
              </span>
            </div>))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1.5 text-[10.5px] font-semibold text-white">
            <Download className="h-3 w-3"/> Export PDF
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-2.5 py-1.5 text-[10.5px] text-slate-300">
            CSV
          </span>
          <span className="ml-auto inline-flex items-center gap-1 font-mono text-[9px] text-slate-500">
            <CalendarCheck className="h-3 w-3"/> signed 16 May
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
        <span className="flex items-center gap-1.5 text-[11px] text-slate-300">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-300"/> Immutable evidence history retained
        </span>
        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300">
          audit ready <ArrowUpRight className="h-3 w-3"/>
        </span>
      </div>
    </div>);
}
