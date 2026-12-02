import { cn } from "@/lib/utils";
const tones = {
    emerald: "border-emerald-400/25 bg-emerald-400/10 text-emerald-200",
    cyan: "border-cyan-400/25 bg-cyan-400/10 text-cyan-200",
    violet: "border-violet-400/25 bg-violet-400/10 text-violet-200",
    amber: "border-amber-400/25 bg-amber-400/10 text-amber-200",
    rose: "border-rose-400/25 bg-rose-400/10 text-rose-200",
    slate: "border-white/12 bg-white/[0.05] text-slate-300",
};
export function Badge({ children, tone = "slate", className, }) {
    return (<span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium tracking-wide", tones[tone], className)}>
      {children}
    </span>);
}
