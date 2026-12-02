"use client";
import { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { AlertTriangle, BarChart3, PieChart, Timer, TrendingUp } from "lucide-react";
import { AnimatedNumber, AreaLineChart, BarChart, DonutChart, RadialGauge, } from "@/components/charts/charts";
import { SectionHeading, Stagger, StaggerItem } from "@/components/ui/reveal";
import { SpatialCard } from "@/components/ui/spatial";
import { cn } from "@/lib/utils";
const palette = {
    emerald: "#3fb68b",
    blue: "#7aa2f7",
    sand: "#c0a36e",
    violet: "#9d8cd6",
    rose: "#d77a7a",
};
const ranges = {
    sprint: {
        labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        series: [
            { name: "Aisha", color: palette.emerald, data: [4, 6, 5, 7, 6, 3, 4] },
            { name: "Meera", color: palette.blue, data: [3, 4, 5, 4, 6, 2, 2] },
            { name: "Sami", color: palette.sand, data: [1, 2, 4, 3, 5, 1, 2] },
            { name: "Noor", color: palette.violet, data: [0, 1, 0, 1, 2, 0, 1] },
        ],
    },
    quarter: {
        labels: ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8"],
        series: [
            { name: "Aisha", color: palette.emerald, data: [14, 22, 26, 31, 28, 34, 30, 35] },
            { name: "Meera", color: palette.blue, data: [10, 14, 18, 22, 24, 21, 26, 26] },
            { name: "Sami", color: palette.sand, data: [6, 8, 12, 9, 14, 16, 15, 16] },
            { name: "Noor", color: palette.violet, data: [2, 3, 2, 5, 4, 6, 5, 7] },
        ],
    },
};
export function Analytics() {
    const [range, setRange] = useState("quarter");
    const active = ranges[range];
    return (<section id="analytics" className="relative isolate scroll-mt-24 overflow-hidden py-20 sm:py-24 lg:py-28">
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="animate-ken-burns absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_20%,rgba(52,211,153,0.12),transparent_70%)]" />
        <div className="dof absolute inset-0"/>
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a0d14] via-[#0a0d14]/80 to-[#0a0d14]"/>
        <div className="vignette absolute inset-0"/>
        <div className="noise-overlay absolute inset-0"/>
      </div>

      <div className="container-page">
        <SectionHeading eyebrow="workload analytics" title={<>
              See who is really doing the work — <span className="text-gradient">at a glance.</span>
            </>} description="Logged hours, verified evidence, and contribution share become clear charts for employees and managers. Imbalances show up in week 4, not at quarter end."/>

        <Stagger className="mt-12 grid gap-4 lg:grid-cols-3">
          <StaggerItem className="lg:col-span-2">
            <SpatialCard className="h-full rounded-3xl p-5 sm:p-6" tilt={3}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-white">
                    <Timer className="h-4 w-4 text-slate-400"/> Logged hours per member
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-slate-500">Hover the chart to inspect each period</p>
                </div>
                <div className="flex rounded-lg border border-white/10 bg-black/20 p-0.5">
                  {["sprint", "quarter"].map((key) => (<button key={key} type="button" onClick={() => setRange(key)} className={cn("relative rounded-md px-3 py-1 text-[11.5px] font-medium capitalize transition-colors", range === key ? "text-white" : "text-slate-500 hover:text-slate-300")}>
                      {range === key && (<motion.span layoutId="range-pill" className="absolute inset-0 rounded-md bg-white/10" transition={{ type: "spring", stiffness: 380, damping: 32 }}/>)}
                      <span className="relative">{key}</span>
                    </button>))}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
                {active.series.map((s) => (<span key={s.name} className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="h-2 w-2 rounded-sm" style={{ background: s.color }}/>
                    {s.name}
                  </span>))}
              </div>

              <div className="mt-3" key={range}>
                <AreaLineChart series={[...active.series]} labels={[...active.labels]}/>
              </div>
            </SpatialCard>
          </StaggerItem>

          <StaggerItem>
            <SpatialCard className="flex h-full flex-col rounded-3xl p-5 sm:p-6" tilt={3}>
              <p className="flex items-center gap-2 text-[13px] font-semibold text-white">
                <PieChart className="h-4 w-4 text-slate-400"/> Contribution share
              </p>
              <p className="mt-0.5 text-[11.5px] text-slate-500">Verified hours · Sprint 4</p>
              <div className="mt-5 flex flex-1 items-center justify-center">
                <DonutChart centerLabel="members" unit="" segments={[
            { label: "Aisha", value: 41, color: palette.emerald },
            { label: "Meera", value: 31, color: palette.blue },
            { label: "Sami", value: 19, color: palette.sand },
            { label: "Noor", value: 9, color: palette.violet },
        ]}/>
              </div>
              <div className="mt-5 flex items-center gap-2 rounded-lg border border-amber-300/15 bg-amber-300/[0.05] px-3 py-2 text-[11px] text-amber-100/80">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300/80"/>
                Noor is below the 10% fairness threshold
              </div>
            </SpatialCard>
          </StaggerItem>

          <StaggerItem className="lg:col-span-2">
            <SpatialCard className="h-full rounded-3xl p-5 sm:p-6" tilt={3}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-white">
                    <BarChart3 className="h-4 w-4 text-slate-400"/> Evidence outcomes per sprint
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-slate-500">Approved, pending and flagged submissions</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  {[
            { label: "Approved", color: palette.emerald },
            { label: "Pending", color: palette.blue },
            { label: "Flagged", color: palette.rose },
        ].map((l) => (<span key={l.label} className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span className="h-2 w-2 rounded-sm" style={{ background: l.color }}/>
                      {l.label}
                    </span>))}
                </div>
              </div>
              <div className="mt-6">
                <BarChart data={[
            [18, 5, 6],
            [24, 4, 5],
            [27, 6, 3],
            [31, 5, 2],
            [34, 4, 2],
            [38, 6, 1],
        ].map(([a, p, f], i) => ({
            label: `Sprint ${i + 1}`,
            values: [
                { key: "Approved", value: a, color: palette.emerald },
                { key: "Pending", value: p, color: palette.blue },
                { key: "Flagged", value: f, color: palette.rose },
            ],
        }))}/>
              </div>
            </SpatialCard>
          </StaggerItem>

          <StaggerItem>
            <SpatialCard className="h-full rounded-3xl p-5 sm:p-6" tilt={3}>
              <p className="flex items-center gap-2 text-[13px] font-semibold text-white">
                <TrendingUp className="h-4 w-4 text-slate-400"/> Team health
              </p>
              <p className="mt-0.5 text-[11.5px] text-slate-500">Updated live as evidence is reviewed</p>
              <div className="mt-6 grid grid-cols-2 gap-5">
                <RadialGauge value={94} label="Evidence coverage" color={palette.emerald}/>
                <RadialGauge value={88} label="On-time approvals" color={palette.blue}/>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/[0.07] pt-4">
                <div>
                  <AnimatedNumber value={84.5} decimals={1} suffix="h" className="font-mono text-lg font-semibold text-white"/>
                  <p className="text-[11px] text-slate-500">Logged this sprint</p>
                </div>
                <div>
                  <AnimatedNumber value={3.2} decimals={1} suffix="h" className="font-mono text-lg font-semibold text-white"/>
                  <p className="text-[11px] text-slate-500">Avg. review time</p>
                </div>
              </div>
            </SpatialCard>
          </StaggerItem>
        </Stagger>
      </div>
    </section>);
}
