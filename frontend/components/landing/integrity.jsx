"use client";
import { Fingerprint, GitPullRequest, History, Gauge, ImageIcon, ShieldCheck } from "lucide-react";
import { SectionHeading, Stagger, StaggerItem } from "@/components/ui/reveal";

// What the system actually checks. (This replaces the earlier placeholder testimonials.)
const checks = [
  {
    icon: GitPullRequest,
    title: "GitHub verification",
    body: "Signed webhooks tie pull requests to tasks. TasqOn flags PRs written by someone else, unmerged work, failing CI, and tiny changes behind many logged hours.",
  },
  {
    icon: Fingerprint,
    title: "Image fingerprints",
    body: "A perceptual hash catches a screenshot that was re-saved or resized and reused on another task, which a plain file hash would miss.",
  },
  {
    icon: ImageIcon,
    title: "Photo metadata",
    body: "If an image carries an EXIF date from before the task even existed, it cannot be proof of that task.",
  },
  {
    icon: Gauge,
    title: "Explainable risk scores",
    body: "Every score lists its reasons: round-number hours, bursts of logging, tasks closed together, and how a member compares with teammates.",
  },
  {
    icon: History,
    title: "Tamper-evident audit log",
    body: "Reviews, status changes and flags are chained with SHA-256, so editing or deleting an old entry is detectable.",
  },
  {
    icon: ShieldCheck,
    title: "Team-scoped access",
    body: "Supervisors review only their own teams, no one reviews their own evidence, and uploaded files are served only to authorised members.",
  },
];
export function Integrity() {
    return (<section id="integrity" className="relative scroll-mt-24 py-20 sm:py-24 lg:py-28">
      <div className="container-page">
        <SectionHeading eyebrow="how it verifies" title={<>
              Built to check the <span className="text-gradient">proof, not just the status.</span>
            </>} description="Six independent checks work together, and each flag explains why it was raised so a supervisor can judge it."/>
        <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {checks.map((c) => (<StaggerItem key={c.title}>
              <div className="glass card-hover h-full rounded-2xl p-6">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500/10 text-emerald-400">
                  <c.icon className="h-5 w-5"/>
                </span>
                <h3 className="mt-4 text-base font-semibold text-white">{c.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{c.body}</p>
              </div>
            </StaggerItem>))}
        </Stagger>
      </div>
    </section>);
}
