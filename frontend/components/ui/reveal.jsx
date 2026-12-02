"use client";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
const easing = [0.22, 1, 0.36, 1];
export function Reveal({ children, className, delay = 0, y = 22, once = true, as = "div", }) {
    const reduce = useReducedMotion();
    const MotionTag = motion[as];
    return (<MotionTag className={className} initial={reduce ? { opacity: 0 } : { opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once, margin: "-80px" }} transition={{ duration: 0.7, delay, ease: easing }}>
      {children}
    </MotionTag>);
}
export const staggerContainer = {
    hidden: {},
    show: {
        transition: { staggerChildren: 0.09, delayChildren: 0.08 },
    },
};
export const staggerItem = {
    hidden: { opacity: 0, y: 22 },
    show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: easing } },
};
export function Stagger({ children, className, }) {
    return (<motion.div className={cn(className)} variants={staggerContainer} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-70px" }}>
      {children}
    </motion.div>);
}
export function StaggerItem({ children, className, }) {
    return (<motion.div variants={staggerItem} className={className}>
      {children}
    </motion.div>);
}
export function SectionHeading({ eyebrow, title, description, align = "center", className, }) {
    return (<div className={cn("flex flex-col gap-4", align === "center" ? "items-center text-center" : "items-start text-left", className)}>
      {eyebrow ? (<Reveal>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-emerald-300/90">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600"/>
            {eyebrow}
          </span>
        </Reveal>) : null}
      <Reveal delay={0.05}>
        <h2 className="text-balance text-3xl font-semibold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-[2.9rem]">
          {title}
        </h2>
      </Reveal>
      {description ? (<Reveal delay={0.12}>
          <p className={cn("max-w-2xl text-balance text-[15px] leading-relaxed text-slate-400 sm:text-base", align === "center" && "mx-auto")}>
            {description}
          </p>
        </Reveal>) : null}
    </div>);
}
