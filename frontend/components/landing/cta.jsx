"use client";

import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/landing-button";
import { Reveal } from "@/components/ui/reveal";

export function CTA() {
  return (
    <section id="cta" className="relative scroll-mt-24 px-4 pb-20 pt-4 sm:pb-24">
      <div className="container-page">
        <Reveal>
          <div className="relative overflow-hidden rounded-[26px] border border-white/10 bg-[#0c1018] px-6 py-12 text-center sm:px-12 sm:py-16 lg:px-20">
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <div className="animate-ken-burns absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_30%,rgba(52,211,153,0.18),transparent_70%)]" />
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0d14]/70 via-[#0a0d14]/85 to-[#0a0d14]" />
              <div className="noise-overlay absolute inset-0" />
              <div className="absolute left-1/2 top-0 h-px w-2/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
            </div>

            <div className="relative mx-auto max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-emerald-300">
                <Sparkles className="h-3 w-3" /> Accountable Teamwork
              </span>

              <h2 className="mt-5 text-balance text-3xl font-semibold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-[2.9rem]">
                Ready to bring verifiable proof to{" "}
                <span className="text-gradient">your team&apos;s work?</span>
              </h2>

              <p className="mx-auto mt-4 max-w-lg text-balance text-[15px] leading-relaxed text-slate-400">
                Create your team workspace, assign tasks with required evidence gates, and give supervisors full visibility into real progress.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Evidence verification gates
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Automated anomaly detection
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Workload &amp; time analytics
                </span>
              </div>

              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <ButtonLink href="/signup" size="lg" className="w-full sm:w-auto">
                  Get Started Free
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </ButtonLink>
                <ButtonLink href="/login" variant="secondary" size="lg" className="w-full sm:w-auto">
                  Sign In to Workspace
                </ButtonLink>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
