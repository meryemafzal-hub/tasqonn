import Link from "next/link";
import { ArrowUpRight, Code2, Globe, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";

const columns = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "Evidence Engine", href: "#evidence-engine" },
      { label: "How It Works", href: "#how-it-works" },
      { label: "Workload Analytics", href: "#analytics" },
    ],
  },
  {
    title: "Platform",
    links: [
      { label: "Kanban Board", href: "/login" },
      { label: "Supervisor Review", href: "/login" },
      { label: "Anomaly Detector", href: "#why" },
      { label: "Workload Reports", href: "#analytics" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Sign In", href: "/login" },
      { label: "Create Account", href: "/signup" },
      { label: "Workspace Dashboard", href: "/dashboard" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.07] bg-[#03060b]">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(52,211,153,0.06),transparent)]" />

      <div className="container-page py-14">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.5fr)]">
          <div>
            <Link href="/" aria-label="TasqOn home">
              <Logo />
            </Link>
            <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-slate-400">
              Accountable teamwork with verifiable proof. Designed for student capstone teams, supervisors, and project groups.
            </p>
            <div className="mt-5 flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <ShieldCheck className="h-4 w-4" /> Evidence verified
              </span>
              <span>·</span>
              <span>Cloud PostgreSQL</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {columns.map((column) => (
              <div key={column.title}>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
                  {column.title}
                </p>
                <ul className="mt-3 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="group inline-flex items-center gap-1 text-[12.5px] text-slate-400 transition-colors hover:text-white"
                      >
                        {link.label}
                        <ArrowUpRight className="h-2.5 w-2.5 opacity-0 transition-opacity group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/[0.07] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} TasqOn. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              All systems operational
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
