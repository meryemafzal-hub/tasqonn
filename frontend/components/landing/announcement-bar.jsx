"use client";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck } from "lucide-react";
export function AnnouncementBar() {
    return (<div className="relative z-40 flex justify-center px-4 pt-4 sm:pt-5">
      <motion.a href="#how-it-works" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className="glass group inline-flex items-center gap-2.5 rounded-full px-3.5 py-1.5 pr-4 text-[11.5px] font-medium text-slate-300 transition-colors hover:text-white sm:text-xs">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-500/15 text-emerald-400">
          <ShieldCheck className="h-3 w-3"/>
        </span>
        <span className="hidden sm:inline">Built for university capstones &amp; project teams</span>
        <span className="sm:hidden">Built for project teams</span>
        <ArrowRight className="h-3 w-3 text-slate-500 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-slate-300"/>
      </motion.a>
    </div>);
}
