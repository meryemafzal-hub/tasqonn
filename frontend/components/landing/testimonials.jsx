"use client";
import { motion } from "framer-motion";
import { BadgeCheck, Building2, Quote, Star, Users } from "lucide-react";
import { SectionHeading, Stagger, StaggerItem } from "@/components/ui/reveal";
const personas = [
    {
        quote: "I was carrying three workstreams while status updates said 'almost done' for weeks. TasqOn made every claim visible. Our first review ended with the work rebalanced — not with me burned out.",
        name: "Aisha Rahman",
        role: "Delivery Lead · Product Engineering",
        company: "Northwind Digital",
        initials: "AR",
        gradient: "from-[#3fb68b] to-[#2a7d63]",
        stat: { label: "hours rebalanced", value: "31h" },
    },
    {
        quote: "Performance reviews are finally objective. I open the contribution report and see what each person delivered, the proof they attached, and my approval history. Reviews take ten minutes, not two hours.",
        name: "Farah Rahman",
        role: "Engineering Manager",
        company: "Meridian Systems",
        initials: "FR",
        gradient: "from-[#7aa2f7] to-[#4a6bb5]",
        stat: { label: "review time saved", value: "62%" },
    },
];
const mini = [
    {
        quote: "The anomaly flag caught a ticket closed in 34 seconds with no commit. That conversation never happens on a Trello board.",
        name: "Meera Kaur",
        role: "Senior Product Designer",
        initials: "MK",
    },
    {
        quote: "We share our contribution ledger with the client before every milestone. Questions changed from 'who did what' to 'what's next'.",
        name: "Sami Joseph",
        role: "Backend Engineer, agency team",
        initials: "SJ",
    },
    {
        quote: "I see workload skew across 14 teams in one dashboard. We step in during week two — not when the quarter closes.",
        name: "Adrian Lim",
        role: "Head of Operations · PMO",
        initials: "AL",
    },
];
const companies = [
    "Northwind Digital",
    "Meridian Systems",
    "Crestline Consulting",
    "Halcyon Health",
    "Bluepeak Logistics",
    "Ashford & Co.",
    "Lumen Analytics",
    "Kingsley Fintech",
];
export function Testimonials() {
    return (<section id="testimonials" className="relative scroll-mt-24 py-20 sm:py-24 lg:py-28">
      <div className="container-page">
        <SectionHeading eyebrow="customer stories" title={<>
              Built for teams that <span className="text-gradient">deliver on proof.</span>
            </>} description="For the people doing the work and the managers accountable for it. TasqOn turns status updates into verifiable evidence."/>

        <div className="mt-12 grid gap-4 lg:grid-cols-2">
          {personas.map((persona, index) => (<motion.figure key={persona.name} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-70px" }} transition={{ duration: 0.65, delay: index * 0.1, ease: [0.22, 1, 0.36, 1] }} className="glass card-hover relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-6 sm:p-7">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, starIndex) => (<Star key={starIndex} className="h-3.5 w-3.5 fill-[#c0a36e] text-[#c0a36e]"/>))}
                  </span>
                  <Quote className="h-6 w-6 text-white/10"/>
                </div>
                <blockquote className="mt-4 text-balance text-[15px] leading-relaxed text-slate-200 sm:text-[16px]">
                  &ldquo;{persona.quote}&rdquo;
                </blockquote>
              </div>

              <figcaption className="mt-6 flex items-end justify-between gap-3 border-t border-white/[0.07] pt-5">
                <div className="flex items-center gap-3">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br ${persona.gradient} text-[12px] font-semibold text-white`}>
                    {persona.initials}
                  </span>
                  <div>
                    <p className="flex items-center gap-1 text-[13px] font-semibold text-white">
                      {persona.name}
                      <BadgeCheck className="h-3.5 w-3.5 text-emerald-500"/>
                    </p>
                    <p className="text-[11.5px] text-slate-500">{persona.role}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-slate-600">
                      <Building2 className="h-3 w-3"/> {persona.company}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-lg font-semibold text-slate-100">{persona.stat.value}</p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">{persona.stat.label}</p>
                </div>
              </figcaption>
            </motion.figure>))}
        </div>

        <Stagger className="mt-4 grid gap-4 sm:grid-cols-3">
          {mini.map((item) => (<StaggerItem key={item.name}>
              <figure className="glass card-hover h-full rounded-xl p-5">
                <blockquote className="text-[12.5px] leading-relaxed text-slate-400">&ldquo;{item.quote}&rdquo;</blockquote>
                <figcaption className="mt-4 flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-full border border-white/10 bg-white/[0.05] text-[9px] font-semibold text-slate-300">
                    {item.initials}
                  </span>
                  <div>
                    <p className="text-[11.5px] font-medium text-slate-200">{item.name}</p>
                    <p className="text-[10px] text-slate-500">{item.role}</p>
                  </div>
                </figcaption>
              </figure>
            </StaggerItem>))}
        </Stagger>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            { value: "100%", label: "Verified deliverables", icon: Users },
            { value: "96%", label: "Idle work surfaced early", icon: BadgeCheck },
            { value: "0", label: "Ghost members hidden", icon: Star },
        ].map((stat) => (<div key={stat.label} className="glass flex items-center gap-3 rounded-xl px-4 py-3">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/10 text-emerald-400">
                <stat.icon className="h-4 w-4"/>
              </span>
              <div>
                <p className="font-mono text-base font-semibold text-white">{stat.value}</p>
                <p className="text-[11px] text-slate-400">{stat.label}</p>
              </div>
            </div>))}
        </div>
      </div>
    </section>);
}
