"use client";

import { motion } from "framer-motion";
import { ArrowRight, Lock } from "lucide-react";
import { HeroMockup } from "@/components/landing/hero-mockup";
import { ButtonLink } from "@/components/ui/landing-button";
import { SpatialCard } from "@/components/ui/spatial";
import { AnimatedNumber } from "@/components/charts/charts";

const ease = [0.22, 1, 0.36, 1];

// Facts about what the product does (not usage statistics).
const stats = [
  { value: 10, suffix: "", label: "Detection rules" },
  { value: 64, suffix: "-bit", label: "Image fingerprints" },
  { value: 256, suffix: "-bit", label: "Hash-chained audit log" },
];

const reveal = (delay) => ({
  initial: { opacity: 0, y: 22 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.75, delay, ease },
});

export function Hero() {
  return (
    <section id="top" className="relative pb-20 pt-10 sm:pt-16 lg:pb-28 lg:pt-20">
      <div className="container-page grid items-center gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12">
        <div className="max-w-2xl">
          <motion.div
            {...reveal(0)}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[12px] font-medium text-slate-300 backdrop-blur-md"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Evidence-of-Work Project Management
          </motion.div>

          <motion.h1
            {...reveal(0.08)}
            className="text-balance text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.03em] text-white sm:text-[3.2rem] lg:text-[3.6rem]"
          >
            Task management with{" "}
            <span className="text-gradient">verifiable proof of work.</span>
          </motion.h1>

          <motion.p
            {...reveal(0.18)}
            className="mt-5 max-w-xl text-[15.5px] leading-relaxed text-slate-400 sm:text-[16.5px]"
          >
            TasqOn brings objective accountability to team deliverables. Completed work is checked against
            evidence, GitHub activity and image fingerprints, and anything suspicious is flagged with the reason.
            Projects can also require evidence before a task may be marked &ldquo;Done&rdquo;.
          </motion.p>

          <motion.div {...reveal(0.28)} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <ButtonLink href="/signup" size="lg" className="w-full sm:w-auto">
              Get Started Free
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </ButtonLink>
            <ButtonLink href="/login" variant="secondary" size="lg" className="w-full sm:w-auto">
              Sign In to Workspace
            </ButtonLink>
          </motion.div>

          <motion.div {...reveal(0.38)} className="mt-10 grid grid-cols-3 gap-2.5 sm:gap-3">
            {stats.map((stat) => (
              <SpatialCard key={stat.label} tilt={6} className="rounded-2xl p-3 sm:p-3.5">
                <AnimatedNumber
                  value={stat.value}
                  suffix={stat.suffix}
                  className="font-mono text-base font-semibold text-white sm:text-lg"
                />
                <p className="mt-0.5 text-[10.5px] leading-tight text-slate-500 sm:text-[11px]">{stat.label}</p>
              </SpatialCard>
            ))}
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 35 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.25, ease }}
          className="relative px-1 sm:px-4 lg:px-0"
        >
          <HeroMockup />
        </motion.div>
      </div>
    </section>
  );
}
