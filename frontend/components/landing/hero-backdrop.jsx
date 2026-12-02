"use client";
import { motion, useScroll, useTransform } from "framer-motion";

export function HeroBackdrop() {
    const { scrollY } = useScroll();
    const y = useTransform(scrollY, [0, 900], [0, 180]);
    const opacity = useTransform(scrollY, [0, 700], [1, 0.35]);
    return (<div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[100svh] min-h-[860px] overflow-hidden">
      <motion.div style={{ y, opacity }} className="absolute inset-0">
        <motion.div initial={{ opacity: 0, scale: 1.12 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0">
          <div className="animate-ken-burns absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_15%,rgba(52,211,153,0.15),transparent_65%),radial-gradient(circle_at_80%_30%,rgba(99,102,241,0.14),transparent_50%),radial-gradient(circle_at_20%_40%,rgba(20,184,166,0.12),transparent_45%)]" />
        </motion.div>
      </motion.div>
      <div className="dof absolute inset-0"/>

      {/* legibility + mood overlays */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0a0d14] via-[#0a0d14]/85 to-[#0a0d14]/35"/>
      <div className="absolute inset-0 bg-gradient-to-b from-[#0a0d14]/70 via-transparent to-[#0a0d14]"/>
      <div className="absolute inset-0 bg-[#0a0d14]/25"/>
      <div className="vignette absolute inset-0"/>
      <div className="noise-overlay absolute inset-0"/>
      <div className="grid-background absolute inset-0 opacity-40"/>
    </div>);
}
