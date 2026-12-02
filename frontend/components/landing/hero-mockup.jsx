"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowRight, Check, CheckCircle2, Clock3, FileImage, GitPullRequest, Paperclip, Pause, Play, ShieldCheck, Sparkles, Users, } from "lucide-react";
import { cn } from "@/lib/utils";
import { SpatialCard } from "@/components/ui/spatial";
const phaseOrder = ["review", "gate", "submitted", "approved"];
const phaseLabel = {
    review: "Working",
    gate: "Evidence gate",
    submitted: "Submitted",
    approved: "Approved",
};
const avatar = "from-violet-400/90 to-indigo-500/90";
export function HeroMockup() {
    const [phase, setPhase] = useState("review");
    const [playing, setPlaying] = useState(true);
    useEffect(() => {
        if (!playing)
            return;
        const timeout = window.setTimeout(() => {
            setPhase((current) => {
                const index = phaseOrder.indexOf(current);
                return phaseOrder[(index + 1) % phaseOrder.length];
            });
        }, phase === "review" ? 2800 : 3200);
        return () => window.clearTimeout(timeout);
    }, [phase, playing]);
    const inReview = phase === "review" || phase === "gate";
    const approved = phase === "approved";
    const evidenceAttached = phase !== "review" && phase !== "gate";
    return (<div className="relative mx-auto w-full max-w-[560px] lg:max-w-none">

      {/* floating metric badges */}
      <motion.div aria-hidden initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7, duration: 0.7 }} className="absolute -left-3 top-[22%] z-30 hidden sm:block lg:-left-10">
        <div className="animate-float-slow flex items-center gap-2 rounded-xl border border-white/12 bg-[#081018]/90 px-3 py-2 shadow-[0_16px_36px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-cyan-400/12 text-cyan-300">
            <Clock3 className="h-3.5 w-3.5"/>
          </span>
          <div className="leading-tight">
            <p className="font-mono text-[12px] font-semibold text-white">+35h</p>
            <p className="text-[10px] text-slate-400">logged this sprint</p>
          </div>
        </div>
      </motion.div>

      <motion.div aria-hidden initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9, duration: 0.7 }} className="absolute -right-2 top-[16%] z-30 hidden sm:block lg:-right-8">
        <div className="animate-float-slower flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-[#07120f]/92 px-3 py-2 shadow-[0_16px_36px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-400/15 text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5"/>
          </span>
          <div className="leading-tight">
            <p className="text-[12px] font-semibold text-white">Evidence approved</p>
            <p className="text-[10px] text-emerald-300/80">by Farah R. · 2m ago</p>
          </div>
        </div>
      </motion.div>

      <motion.div aria-hidden initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.7 }} className="absolute -bottom-5 left-2 z-30 sm:-bottom-7 sm:left-6">
        <div className="animate-float-slow flex items-center gap-2 rounded-xl border border-white/12 bg-[#081018]/92 px-3 py-2 shadow-[0_16px_36px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-violet-400/12 text-violet-300">
            <Users className="h-3.5 w-3.5"/>
          </span>
          <div className="leading-tight">
            <p className="text-[12px] font-semibold text-white">Zero ghost members</p>
            <p className="text-[10px] text-slate-400">4/4 contributors verified</p>
          </div>
        </div>
      </motion.div>

      {/* main app window */}
      <SpatialCard tilt={3} className="overflow-hidden rounded-2xl">
        <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"/>

        {/* window chrome */}
        <div className="flex items-center gap-2.5 border-b border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5">
          <div className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70"/>
            <span className="h-2.5 w-2.5 rounded-full bg-amber-300/70"/>
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70"/>
          </div>
          <div className="mx-auto flex items-center gap-1.5 rounded-md border border-white/8 bg-black/30 px-2.5 py-1 font-mono text-[10px] text-slate-400">
            <ShieldCheck className="h-3 w-3 text-emerald-400/80"/>
            tasqon.app/acme/atlas-board
          </div>
          <button type="button" onClick={() => setPlaying((v) => !v)} className="grid h-6 w-6 place-items-center rounded-md border border-white/10 bg-white/5 text-slate-400 transition-colors hover:text-white" aria-label={playing ? "Pause preview animation" : "Play preview animation"}>
            {playing ? <Pause className="h-3 w-3"/> : <Play className="h-3 w-3"/>}
          </button>
        </div>

        {/* board header */}
        <div className="flex items-center justify-between gap-2 px-3.5 pb-2 pt-3">
          <div>
            <p className="text-[12px] font-semibold text-white">Atlas Platform · Product Engineering</p>
            <p className="font-mono text-[9.5px] uppercase tracking-widest text-slate-500">
              sprint 4 · evidence gate on
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="flex -space-x-1.5">
              {["AR", "MK", "SJ"].map((initials, i) => (<span key={initials} className={cn("grid h-5 w-5 place-items-center rounded-full border border-[#060b14] bg-gradient-to-br text-[8px] font-bold text-white", i === 0 ? avatar : i === 1 ? "from-cyan-400/90 to-sky-500/90" : "from-emerald-400/90 to-teal-500/90")}>
                  {initials}
                </span>))}
            </span>
            <span className="rounded-md border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
              +1
            </span>
          </div>
        </div>

        {/* columns */}
        <div className="grid grid-cols-3 gap-2 px-3 pb-3">
          {/* TO DO */}
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2">
            <ColumnHeader label="To do" count={2} dot="bg-slate-500"/>
            <MiniCard title="Literature review matrix" meta="AR" tone="slate"/>
            <MiniCard title="API contract draft" meta="SJ" tone="slate"/>
          </div>

          {/* IN REVIEW / DONE */}
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2">
            <ColumnHeader label="In review" count={inReview ? 1 : 0} dot={inReview ? "bg-amber-400" : "bg-emerald-600"}/>
            <AnimatePresence mode="popLayout" initial={false}>
              {inReview ? (<motion.div key="active-card" layout initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.94, y: 10 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className={cn("relative rounded-lg border bg-[#0b1420] p-2 shadow-lg", phase === "gate" ? "border-amber-400/45" : "border-white/12")}>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="rounded bg-cyan-400/10 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-cyan-300">
                      auth
                    </span>
                    <span className="grid h-4 w-4 place-items-center rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 text-[7px] font-bold text-white">
                      AR
                    </span>
                  </div>
                  <p className="text-[10.5px] font-semibold leading-snug text-white">
                    Auth flow + session tests
                  </p>
                  <div className="mt-1.5 flex items-center gap-1">
                    <span className="flex items-center gap-0.5 rounded bg-white/[0.05] px-1 py-0.5 font-mono text-[8px] text-slate-400">
                      <Clock3 className="h-2 w-2"/> 6.5h
                    </span>
                    <span className={cn("flex items-center gap-0.5 rounded px-1 py-0.5 font-mono text-[8px]", evidenceAttached
                ? "bg-emerald-400/10 text-emerald-300"
                : "bg-amber-400/10 text-amber-300")}>
                      <Paperclip className="h-2 w-2"/>
                      {evidenceAttached ? "evidence" : "0 proof"}
                    </span>
                  </div>
                </motion.div>) : (<motion.div key="placeholder-card" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-lg border border-dashed border-white/8 p-2">
                  <p className="text-[9.5px] leading-snug text-slate-500">
                    Review queue is clear. Every claim is backed by proof.
                  </p>
                </motion.div>)}
            </AnimatePresence>
            <MiniCard title="Report outline v2" meta="MK" tone="slate" className="mt-2"/>
          </div>

          {/* DONE */}
          <div className={cn("rounded-xl border p-2 transition-colors duration-500", approved
            ? "border-emerald-400/30 bg-emerald-400/[0.055]"
            : "border-white/[0.07] bg-white/[0.02]")}>
            <ColumnHeader label="Done" count={approved ? 3 : 2} dot="bg-emerald-600"/>
            <MiniCard title="DB schema migration" meta="MK" tone="done"/>
            <MiniCard title="CI pipeline setup" meta="SJ" tone="done"/>
            <AnimatePresence>
              {approved && (<motion.div initial={{ opacity: 0, y: -10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ type: "spring", stiffness: 260, damping: 22 }} className="mt-2 rounded-lg border border-emerald-400/40 bg-emerald-400/10 p-2">
                  <div className="flex items-start gap-1">
                    <CheckCircle2 className="mt-px h-2.5 w-2.5 shrink-0 text-emerald-300"/>
                    <p className="text-[10px] font-semibold leading-snug text-emerald-100">
                      Auth flow + session tests
                    </p>
                  </div>
                  <p className="mt-1 font-mono text-[8px] text-emerald-300/80">
                    PR #41 · verified by manager
                  </p>
                </motion.div>)}
            </AnimatePresence>
          </div>
        </div>

        {/* status strip */}
        <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] bg-black/25 px-3.5 py-2">
          <div className="flex items-center gap-1.5">
            {phaseOrder.map((step) => (<span key={step} className={cn("h-1 rounded-full transition-all duration-500", phase === step ? "w-6 bg-emerald-600" : "w-3 bg-white/12")}/>))}
            <span className="ml-1 font-mono text-[9px] uppercase tracking-wider text-slate-400">
              {phaseLabel[phase]}
            </span>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-wider text-emerald-400/80">
            Interactive preview
          </span>
        </div>
      </SpatialCard>

      {/* overlays */}
      <AnimatePresence>
        {phase === "gate" && (<motion.div key="gate" initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: -6 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-x-3 bottom-12 z-20 rounded-xl border border-amber-400/35 bg-[#0b0f18]/97 p-3 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:inset-x-6">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-widest text-amber-300">
                <AlertTriangle className="h-2.5 w-2.5"/> anomaly flagged
              </span>
              <span className="font-mono text-[8px] text-slate-500">gate #A-1042</span>
            </div>
            <p className="text-[11.5px] font-semibold text-white">
              Evidence required before &ldquo;Done&rdquo;
            </p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-slate-400">
              No commit, screenshot, or recording linked. Task was bounced back to review.
            </p>
            <div className="mt-2 flex gap-1.5">
              {[
                { icon: GitPullRequest, label: "PR link" },
                { icon: FileImage, label: "Screenshot" },
            ].map((item) => (<span key={item.label} className="flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-1 text-[9px] text-slate-300">
                  <item.icon className="h-2.5 w-2.5 text-cyan-300"/>
                  {item.label}
                </span>))}
              <span className="ml-auto flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[9px] font-semibold text-white">
                Attach <ArrowRight className="h-2.5 w-2.5"/>
              </span>
            </div>
          </motion.div>)}

        {phase === "submitted" && (<motion.div key="submitted" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="absolute inset-x-4 bottom-12 z-20 flex items-center gap-2.5 rounded-xl border border-white/12 bg-[#0a121d]/97 p-2.5 shadow-2xl backdrop-blur-xl sm:inset-x-10">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-cyan-400/12 text-cyan-300">
              <GitPullRequest className="h-4 w-4"/>
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10.5px] font-semibold text-white">
                Evidence attached · PR #41 + 2 screenshots
              </p>
              <p className="font-mono text-[8.5px] uppercase tracking-wider text-cyan-300/80">
                waiting on manager
              </p>
            </div>
            <span className="shrink-0 rounded-md bg-emerald-400/15 px-2 py-1 font-mono text-[8.5px] text-emerald-300">
              approve
            </span>
          </motion.div>)}

        {phase === "approved" && (<motion.div key="approved" initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }} transition={{ type: "spring", stiffness: 240, damping: 24 }} className="absolute inset-x-4 bottom-12 z-20 flex items-center gap-2.5 rounded-xl border border-emerald-400/35 bg-[#06130f]/97 p-2.5 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:inset-x-10">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-400/15 text-emerald-300">
              <ShieldCheck className="h-4 w-4"/>
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10.5px] font-semibold text-white">
                Verified by Farah R. · evidence accepted
              </p>
              <p className="font-mono text-[8.5px] uppercase tracking-wider text-emerald-300/80">
                6.5h credited to Aisha R.
              </p>
            </div>
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-[#04140f]">
              <Check className="h-3.5 w-3.5"/>
            </span>
          </motion.div>)}
      </AnimatePresence>

      <div className="mt-5 hidden items-center justify-center gap-1.5 text-[10px] text-slate-500 sm:flex">
        <Sparkles className="h-3 w-3 text-emerald-400/70"/>
        Live visualization of the evidence verification gate.
      </div>
    </div>);
}
function ColumnHeader({ label, count, dot }) {
    return (<div className="mb-1.5 flex items-center justify-between">
      <span className="flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.13em] text-slate-400">
        <span className={cn("h-1 w-1 rounded-full", dot)}/>
        {label}
      </span>
      <span className="rounded bg-white/[0.06] px-1 font-mono text-[8px] text-slate-400">{count}</span>
    </div>);
}
function MiniCard({ title, meta, tone, className, }) {
    return (<div className={cn("rounded-lg border p-2", tone === "done"
            ? "border-emerald-400/18 bg-emerald-400/[0.055]"
            : "border-white/[0.08] bg-[#0a111b]", className)}>
      <div className="flex items-center justify-between gap-1">
        <p className={cn("text-[10px] font-medium leading-snug", tone === "done" ? "text-emerald-100/90" : "text-slate-200")}>
          {title}
        </p>
        {tone === "done" && <Check className="h-2.5 w-2.5 shrink-0 text-emerald-400"/>}
      </div>
      <p className="mt-1 font-mono text-[8px] uppercase tracking-wider text-slate-500">{meta}</p>
    </div>);
}
