"use client";

import { AnnouncementBar } from "@/components/landing/announcement-bar";
import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";
import { HeroBackdrop } from "@/components/landing/hero-backdrop";
import { ProblemSolution } from "@/components/landing/problem-solution";
import { Features } from "@/components/landing/features";
import { Analytics } from "@/components/landing/analytics";
import { Workflow } from "@/components/landing/workflow";
import { Testimonials } from "@/components/landing/testimonials";
import { CTA } from "@/components/landing/cta";
import { Footer } from "@/components/landing/footer";
import { ScrollProgress } from "@/components/landing/scroll-progress";

export default function HomePage() {
  return (
    <div className="relative isolate overflow-x-clip bg-[#0a0d14] text-[#d5dbe5]">
      <HeroBackdrop />
      <ScrollProgress />
      <AnnouncementBar />
      <Navbar />
      <main>
        <Hero />
        <ProblemSolution />
        <Features />
        <Analytics />
        <Workflow />
        <Testimonials />
        <CTA />
      </main>
      <Footer />
    </div>
  );
}
