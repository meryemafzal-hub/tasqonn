"use client";
import { motion } from "framer-motion";
import { AlertTriangle, BadgeCheck, BarChart3, Check, Clock3, Crown, EyeOff, Fingerprint, ShieldCheck, Users, X, } from "lucide-react";
import { SectionHeading, Stagger, StaggerItem } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";
const legacyFailures = [
    "Cards close on a single click — no proof ever attached",
    "Idle members stay invisible until review season",
    "Credit goes to the loudest voice, not the real work",
    "Managers see a tidy board, not a fair process",
];
const tasqonAdvantages = [
    "Every Done card carries commits, screenshots, or recordings",
    "Manager sign-off is required before a task can complete",
    "Anomaly engine flags empty proof and suspicious timestamps",
    "Contribution ledger exports per-member proof and logged hours",
];
export function ProblemSolution() {
    return (<section id="why" className="relative py-20 sm:py-24 lg:py-28">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      </div>

      <div className="container-page">
        <SectionHeading eyebrow="why generic boards fail" title={<>
              Trello tracks cards.
              <br className="hidden sm:block"/> TasqOn tracks{" "}
              <span className="text-gradient">accountability.</span>
            </>} description="Generic kanban boards were built to track cards, not accountability. They record intent, not evidence — and performance reviews, client billing, and audits are where that gap hurts most."/>

        <Stagger className="mt-12 grid gap-4 sm:mt-14 sm:grid-cols-2 lg:grid-cols-6">
          <StaggerItem className="lg:col-span-3">
            <div className="card-hover group relative h-full overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-xl p-6 sm:p-7">
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-rose-400/40 to-transparent"/>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-rose-400/20 bg-rose-400/[0.07] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-rose-300">
                    <EyeOff className="h-3 w-3"/> blind trust
                  </div>
                  <h3 className="text-xl font-semibold tracking-tight text-white">
                    The generic task board
                  </h3>
                  <p className="mt-1.5 text-[13px] text-slate-500">
                    Trello · Jira · Notion boards
                  </p>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/8 bg-white/[0.03] text-slate-500">
                  <X className="h-5 w-5"/>
                </span>
              </div>

              <ul className="mt-5 space-y-3">
                {legacyFailures.map((item) => (<li key={item} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-400">
                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-rose-400/10 text-rose-300">
                      <X className="h-2.5 w-2.5"/>
                    </span>
                    {item}
                  </li>))}
              </ul>

              <div className="mt-6 rounded-xl border border-white/[0.07] bg-black/30 p-3">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  <span>contribution visibility</span>
                  <span className="text-rose-300">12%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div initial={{ width: 0 }} whileInView={{ width: "12%" }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.3 }} className="h-full rounded-full bg-gradient-to-r from-rose-500/70 to-rose-400"/>
                </div>
              </div>
            </div>
          </StaggerItem>

          <StaggerItem className="lg:col-span-3">
            <div className="card-hover group relative h-full overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-b from-emerald-500/[0.06] to-white/[0.02] backdrop-blur-xl p-6 sm:p-7">
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"/>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/[0.09] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-300">
                    <Fingerprint className="h-3 w-3"/> objective proof
                  </div>
                  <h3 className="text-xl font-semibold tracking-tight text-white">The TasqOn board</h3>
                  <p className="mt-1.5 text-[13px] text-emerald-200/50">
                    evidence-first · manager verified
                  </p>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                  <ShieldCheck className="h-5 w-5"/>
                </span>
              </div>

              <ul className="mt-5 space-y-3">
                {tasqonAdvantages.map((item) => (<li key={item} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-300">
                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
                      <Check className="h-2.5 w-2.5"/>
                    </span>
                    {item}
                  </li>))}
              </ul>

              <div className="mt-6 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] p-3">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-emerald-200/60">
                  <span>contribution visibility</span>
                  <span className="text-emerald-300">100%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div initial={{ width: 0 }} whileInView={{ width: "100%" }} viewport={{ once: true }} transition={{ duration: 1.2, delay: 0.35 }} className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300"/>
                </div>
              </div>
            </div>
          </StaggerItem>

          <StaggerItem className="lg:col-span-2">
            <div className="card-hover h-full rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-xl p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-400/12 text-amber-300">
                  <AlertTriangle className="h-4 w-4"/>
                </span>
                <h3 className="text-[15px] font-semibold text-white">Anomaly engine</h3>
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-slate-500">
                Suspicious completions surface automatically — before review day.
              </p>
              <div className="mt-4 space-y-2">
                {[
            { label: "No evidence attached", time: "2m", tone: "amber" },
            { label: "Task closed in 34 seconds", time: "18m", tone: "rose" },
        ].map((alert) => (<div key={alert.label} className={cn("flex items-center justify-between rounded-lg border px-2.5 py-2", alert.tone === "amber"
                ? "border-amber-400/20 bg-amber-400/[0.06]"
                : "border-rose-400/20 bg-rose-400/[0.06]")}>
                    <span className="flex items-center gap-1.5 text-[11.5px] text-slate-300">
                      <span className={cn("h-1 w-1 rounded-full", alert.tone === "amber" ? "bg-amber-400" : "bg-rose-400")}/>
                      {alert.label}
                    </span>
                    <span className="font-mono text-[9.5px] text-slate-500">{alert.time}</span>
                  </div>))}
              </div>
            </div>
          </StaggerItem>

          <StaggerItem className="lg:col-span-2">
            <div className="card-hover h-full rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-xl p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-400/12 text-cyan-300">
                  <BarChart3 className="h-4 w-4"/>
                </span>
                <h3 className="text-[15px] font-semibold text-white">Workload skew</h3>
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-slate-500">
                Spot the 80/10/10 split while there is still time to fix it.
              </p>
              <div className="mt-4 space-y-2">
                {[
            { name: "Aisha", value: 78, tone: "bg-rose-400" },
            { name: "Meera", value: 14, tone: "bg-amber-300" },
            { name: "Sami", value: 8, tone: "bg-cyan-300" },
        ].map((member, index) => (<div key={member.name} className="flex items-center gap-2">
                    <span className="w-10 shrink-0 text-[10.5px] text-slate-400">{member.name}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                      <motion.div initial={{ width: 0 }} whileInView={{ width: `${member.value}%` }} viewport={{ once: true }} transition={{ duration: 0.9, delay: 0.2 + index * 0.1 }} className={cn("h-full rounded-full", member.tone)}/>
                    </div>
                    <span className="w-7 shrink-0 text-right font-mono text-[9.5px] text-slate-500">
                      {member.value}%
                    </span>
                  </div>))}
              </div>
              <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-2.5 py-1.5 text-[10.5px] text-rose-200">
                <AlertTriangle className="h-3 w-3"/> Imbalance detected · one member owns 78%
              </div>
            </div>
          </StaggerItem>

          <StaggerItem className="lg:col-span-2">
            <div className="card-hover h-full rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-xl p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-400/12 text-violet-300">
                  <Users className="h-4 w-4"/>
                </span>
                <h3 className="text-[15px] font-semibold text-white">Role-based portals</h3>
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-slate-500">
                Everyone sees exactly what their role needs — nothing more.
              </p>
              <div className="mt-4 space-y-2">
                {[
            { icon: Crown, label: "Admin", desc: "Org + team setup", tone: "text-violet-300" },
            { icon: BadgeCheck, label: "Manager", desc: "Approve evidence", tone: "text-emerald-300" },
            { icon: Clock3, label: "Member", desc: "Work + log proof", tone: "text-cyan-300" },
        ].map((role) => (<div key={role.label} className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-2">
                    <role.icon className={cn("h-3.5 w-3.5", role.tone)}/>
                    <span className="text-[11.5px] font-medium text-slate-200">{role.label}</span>
                    <span className="ml-auto text-[10px] text-slate-500">{role.desc}</span>
                  </div>))}
              </div>
            </div>
          </StaggerItem>
        </Stagger>
      </div>
    </section>);
}
