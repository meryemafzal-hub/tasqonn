import { cn } from "@/lib/utils";
export function LogoMark({ className }) {
    return (<span className={cn("relative grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-gradient-to-br from-emerald-600 to-teal-800 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.85)]", className)} aria-hidden="true">
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none">
        <path d="M12 2.7 4.9 5.4v5.9c0 4.2 2.9 8.1 7.1 9.9 4.2-1.8 7.1-5.7 7.1-9.9V5.4L12 2.7Z" fill="#04140f" fillOpacity="0.92"/>
        <path d="m8.9 11.9 2.2 2.2 4.2-4.6" stroke="#6ee7b7" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </span>);
}
export function Logo({ className, compact = false, }) {
    return (<span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      {!compact && (<span className="flex flex-col leading-none">
          <span className="text-[17px] font-bold tracking-tight text-white">
            Tasq<span className="text-emerald-300">On</span>
          </span>
          <span className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.2em] text-slate-500">
            proof of work
          </span>
        </span>)}
    </span>);
}
