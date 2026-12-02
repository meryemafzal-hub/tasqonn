"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/landing-button";
import { cn } from "@/lib/utils";
const links = [
    { label: "Features", href: "#features" },
    { label: "How It Works", href: "#how-it-works" },
    { label: "Evidence Engine", href: "#evidence-engine" },
    { label: "Workload Analytics", href: "#analytics" },
];
export function Navbar() {
    const [scrolled, setScrolled] = useState(false);
    const [open, setOpen] = useState(false);
    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 12);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);
    return (<header className="sticky top-0 z-50">
      <div className={cn("transition-all duration-500", scrolled
            ? "border-b border-white/[0.07] bg-[#0a0d14]/70 backdrop-blur-xl backdrop-saturate-150"
            : "border-b border-transparent bg-transparent")}>
        <nav className="container-page flex h-16 items-center justify-between gap-4 sm:h-[68px]">
          <Link href="/" className="group flex items-center" aria-label="TasqOn home">
            <Logo className="transition-transform duration-300 group-hover:-translate-y-0.5"/>
          </Link>

          <div className="hidden items-center gap-0.5 lg:flex">
            {links.map((link) => (<Link key={link.label} href={link.href} className="group relative rounded-full px-3.5 py-2 text-[13.5px] font-medium text-slate-400 transition-colors hover:text-white">
                {link.label}
                <span className="absolute inset-x-3.5 -bottom-0.5 h-px scale-x-0 bg-gradient-to-r from-transparent via-slate-300/60 to-transparent transition-transform duration-300 group-hover:scale-x-100"/>
              </Link>))}
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <Link href="/login" className="hidden rounded-xl px-3.5 py-2 text-[13.5px] font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white sm:block">
              Log In
            </Link>
            <ButtonLink href="/signup" size="sm" className="hidden sm:inline-flex">
              Get Started
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"/>
            </ButtonLink>
            <button type="button" onClick={() => setOpen((v) => !v)} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-slate-200 lg:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
              {open ? <X className="h-4.5 w-4.5"/> : <Menu className="h-4.5 w-4.5"/>}
            </button>
          </div>
        </nav>
      </div>

      <AnimatePresence>
        {open && (<motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden border-b border-white/10 bg-[#0a0d14]/92 backdrop-blur-xl lg:hidden">
            <div className="container-page flex flex-col gap-1 py-4">
              {links.map((link) => (<Link key={link.label} href={link.href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white">
                  {link.label}
                </Link>))}
              <div className="mt-3 flex flex-col gap-2">
                <ButtonLink href="/signup" size="md" onClick={() => setOpen(false)}>
                  Get Started
                  <ArrowUpRight className="h-4 w-4"/>
                </ButtonLink>
                <ButtonLink href="/login" variant="secondary" size="md" onClick={() => setOpen(false)}>
                  Log In
                </ButtonLink>
              </div>
            </div>
          </motion.div>)}
      </AnimatePresence>
    </header>);
}
