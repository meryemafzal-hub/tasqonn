"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BadgeCheck, Check, CheckCircle2, CircleUserRound, Clock3, FileImage, GitPullRequest, Paperclip, Pause, Play, ShieldCheck, Sparkles, ThumbsDown, ThumbsUp, Timer, UserPlus, X, } from "lucide-react";
import Link from "next/link";
import { SectionHeading, Reveal } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";
const steps = [
    {
        n: "01",
        title: "Assign the task",
        icon: UserPlus,
        short: "Assign",
        body: "Break project scope into owned, estimated tasks. Every task has a single accountable member and a manager-visible deadline.",
        bullets: ["Estimated deliverables", "Clear single owner", "Sprint deadlines"],
    },
    {
        n: "02",
        title: "Work & log time",
        icon: Timer,
        short: "Log",
        body: "Members start a timer or log hours against the task. Time entries stack into the contribution ledger automatically.",
        bullets: ["One-click timer", "Manual hour entries", "Sprint hour totals"],
    },
    {
        n: "03",
        title: "Attach evidence",
        icon: Paperclip,
        short: "Prove",
        body: "Before a card can reach Done, the owner attaches proof: PR link, screenshots, test reports, or a demo recording.",
        bullets: ["GitHub PR linking", "Screenshots & docs", "Screen recordings"],
    },
    {
        n: "04",
        title: "Manager verifies",
        icon: ShieldCheck,
        short: "Verify",
        body: "Your manager reviews the evidence and approves or rejects it. Only then is the task verified — and credited.",
        bullets: ["Approve / reject loop", "Rejection reason required", "Verified contribution"],
    },
];
export function Workflow() {
    const [step, setStep] = useState(0);
    const [auto, setAuto] = useState(true);
    useEffect(() => {
        if (!auto)
            return;
        const timer = window.setTimeout(() => setStep((s) => (s + 1) % steps.length), 5200);
        return () => window.clearTimeout(timer);
    }, [step, auto]);
    const active = steps[step];
    return (<section id="how-it-works" className="relative scroll-mt-24 py-20 sm:py-24 lg:py-28">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"/>
      </div>

      <div className="container-page">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading align="left" eyebrow="the accountable workflow" title={<>
                From &ldquo;trust me&rdquo; to <span className="text-gradient">verified in four steps.</span>
              </>} description="This is the exact loop your team runs every sprint. Click a step — or let it autoplay — to see what each role experiences." className="max-w-2xl"/>
          <Reveal delay={0.15}>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setAuto((v) => !v)} className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-2 text-[12px] font-medium text-slate-300 transition-colors hover:text-white hover:border-white/20">
                {auto ? <Pause className="h-3 w-3"/> : <Play className="h-3 w-3"/>}
                {auto ? "Pause autoplay" : "Autoplay"}
              </button>
            </div>
          </Reveal>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((item, index) => {
            const isActive = index === step;
            const done = index < step;
            return (<button key={item.n} type="button" onClick={() => {
                    setStep(index);
                    setAuto(false);
                }} aria-pressed={isActive} className={cn("group relative overflow-hidden rounded-xl border p-3.5 text-left transition-all duration-300", isActive
                    ? "border-emerald-400/35 bg-emerald-400/[0.07] shadow-[0_20px_50px_-30px_rgba(0,0,0,0.85)]"
                    : "border-white/[0.07] bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.04]")}>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className={cn("grid h-7 w-7 place-items-center rounded-lg border text-[11px] font-mono", isActive
                    ? "border-emerald-400/30 bg-emerald-400/15 text-emerald-300"
                    : done
                        ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-400/80"
                        : "border-white/10 bg-white/[0.03] text-slate-400")}>
                      {done ? <Check className="h-3.5 w-3.5"/> : item.n}
                    </span>
                    <span className={cn("text-[13px] font-semibold", isActive ? "text-white" : "text-slate-300")}>
                      {item.title}
                    </span>
                  </span>
                  <item.icon className={cn("h-4 w-4 transition-colors", isActive ? "text-emerald-300" : "text-slate-600 group-hover:text-slate-400")}/>
                </div>
                <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500">{item.body}</p>
                <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/[0.05]">
                  {isActive && auto && (<motion.div key={`progress-${step}`} initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: 5.2, ease: "linear" }} className="h-full bg-gradient-to-r from-emerald-400 to-cyan-300"/>)}
                  {isActive && !auto && (<div className="h-full w-full bg-gradient-to-r from-emerald-400 to-cyan-300"/>)}
                </div>
              </button>);
        })}
        </div>

        <Reveal className="mt-4">
          <div className="relative overflow-hidden glass rounded-2xl p-5 sm:p-6 lg:p-8">
            <div className="pointer-events-none absolute inset-x-16 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"/>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center lg:gap-10">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-300">
                  <Sparkles className="h-3 w-3"/> step {active.n}
                </span>
                <h3 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-[27px]">
                  {active.title}
                </h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-slate-400">{active.body}</p>
                <ul className="mt-4 space-y-2">
                  {active.bullets.map((bullet) => (<li key={bullet} className="flex items-center gap-2 text-[12.5px] text-slate-300">
                      <span className="grid h-4 w-4 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
                        <Check className="h-2.5 w-2.5"/>
                      </span>
                      {bullet}
                    </li>))}
                </ul>
              </div>

              <div className="relative">
                <div className="dot-background absolute inset-0 -z-10 rounded-2xl opacity-25"/>
                <AnimatePresence mode="wait">
                  <motion.div key={step} initial={{ opacity: 0, y: 16, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="rounded-xl border border-white/[0.09] bg-[#0e131c]/80 backdrop-blur-xl p-4 sm:p-5">
                    {step === 0 && <AssignVisual />}
                    {step === 1 && <LogTimeVisual />}
                    {step === 2 && <EvidenceVisual />}
                    {step === 3 && <VerifyVisual />}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>);
}
function Shell({ title, badge, children }) {
    return (<div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[12px] font-semibold text-white">{title}</p>
        <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
          {badge}
        </span>
      </div>
      {children}
    </div>);
}
function AssignVisual() {
    return (<Shell title="New task · Atlas Platform" badge="member view">
      <div className="space-y-2.5">
        <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
          <p className="font-mono text-[9px] uppercase tracking-wider text-slate-500">task title</p>
          <p className="text-[12.5px] font-medium text-white">Build evidence upload + validation flow</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-wider text-slate-500">owner</p>
            <p className="mt-1 flex items-center gap-1.5 text-[11.5px] text-slate-200">
              <span className="grid h-4.5 w-4.5 place-items-center rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 text-[7px] font-bold text-white">
                AR
              </span>
              Aisha Rahman
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-wider text-slate-500">estimate</p>
            <p className="mt-1 text-[11.5px] text-slate-200">8 story points</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-amber-400/25 bg-amber-400/10 px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-amber-200">
            evidence required
          </span>
          <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-slate-400">
            due fri 18:00
          </span>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <span className="flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white">
            <UserPlus className="h-3 w-3"/> Assign task
          </span>
          <span className="flex items-center gap-1 rounded-md border border-white/12 px-2.5 py-1.5 text-[11px] text-slate-400">
            <X className="h-3 w-3"/> Cancel
          </span>
        </div>
      </div>
    </Shell>);
}
function LogTimeVisual() {
    return (<Shell title="Time tracking · active task" badge="member view">
      <div className="space-y-3">
        <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/[0.05] p-3">
          <div className="flex items-center justify-between">
            <p className="text-[11.5px] text-slate-300">Auth flow + session tests</p>
            <span className="flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 font-mono text-[9px] text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600"/> running
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-white">02:14:36</p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-black/40">
            <motion.div initial={{ width: "12%" }} animate={{ width: ["12%", "68%", "44%"] }} transition={{ duration: 6, repeat: Infinity, repeatType: "reverse" }} className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300"/>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "Today", value: "4.2h" },
            { label: "Sprint", value: "26h" },
            { label: "Team", value: "84h" },
        ].map((stat) => (<div key={stat.label} className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-2 text-center">
              <p className="font-mono text-[12px] font-semibold text-white">{stat.value}</p>
              <p className="text-[9.5px] text-slate-500">{stat.label}</p>
            </div>))}
        </div>
        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-2">
          <span className="flex items-center gap-1.5 text-[11px] text-slate-300">
            <Clock3 className="h-3.5 w-3.5 text-cyan-300"/> Auto-synced to contribution ledger
          </span>
          <span className="font-mono text-[9px] uppercase tracking-wider text-emerald-300">synced</span>
        </div>
      </div>
    </Shell>);
}
function EvidenceVisual() {
    return (<Shell title="Evidence gateway · move to Done" badge="gate active">
      <div className="space-y-2.5">
        <div className="rounded-lg border border-dashed border-emerald-400/35 bg-emerald-400/[0.05] p-4 text-center">
          <span className="mx-auto grid h-9 w-9 place-items-center rounded-lg bg-emerald-400/12 text-emerald-300">
            <Paperclip className="h-4 w-4"/>
          </span>
          <p className="mt-2 text-[12px] font-semibold text-white">Drop proof of work</p>
          <p className="text-[10.5px] text-slate-400">PNG, PDF, MP4, or a GitHub PR link</p>
        </div>
        {[
            { icon: GitPullRequest, label: "PR #41 · auth flow", meta: "linked", tone: "emerald" },
            { icon: FileImage, label: "session-tests.png", meta: "1.2 MB", tone: "cyan" },
        ].map((file) => (<div key={file.label} className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.02] px-2.5 py-2">
            <file.icon className={cn("h-3.5 w-3.5", file.tone === "emerald" ? "text-emerald-300" : "text-cyan-300")}/>
            <span className="flex-1 truncate text-[11px] text-slate-200">{file.label}</span>
            <span className="font-mono text-[9px] text-slate-500">{file.meta}</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400"/>
          </div>))}
        <div className="flex items-center justify-between rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-2.5 py-2">
          <span className="text-[10.5px] text-amber-200">Attempting Done without proof is blocked</span>
          <span className="font-mono text-[9px] uppercase tracking-wider text-amber-300">403</span>
        </div>
      </div>
    </Shell>);
}
function VerifyVisual() {
    return (<Shell title="Manager approval queue" badge="manager view">
      <div className="space-y-2.5">
        <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold text-white">Auth flow + session tests</p>
            <span className="rounded border border-cyan-400/25 bg-cyan-400/10 px-1.5 py-0.5 font-mono text-[8.5px] uppercase text-cyan-200">
              pending
            </span>
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[9.5px] text-slate-500">
            <CircleUserRound className="h-3 w-3"/> Aisha R. · 6.5h logged
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["PR #41", "2 screenshots", "demo.mp4"].map((tag) => (<span key={tag} className="rounded border border-white/10 bg-black/25 px-1.5 py-0.5 text-[9.5px] text-slate-300">
                {tag}
              </span>))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-[10.5px] font-semibold text-white">
              <ThumbsUp className="h-3 w-3"/> Approve
            </span>
            <span className="flex items-center gap-1 rounded-md border border-white/12 px-2.5 py-1.5 text-[10.5px] text-slate-300">
              <ThumbsDown className="h-3 w-3"/> Reject
            </span>
            <span className="ml-auto font-mono text-[9px] text-slate-500">anomaly scan ✓</span>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-emerald-400/25 bg-emerald-400/[0.07] px-2.5 py-2">
          <BadgeCheck className="h-4 w-4 text-emerald-300"/>
          <span className="text-[10.5px] text-emerald-100">
            Task verified · 6.5h credited to Aisha · report updated
          </span>
        </div>
      </div>
    </Shell>);
}
