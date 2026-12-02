import Link from "next/link";
import { cn } from "@/lib/utils";
const base = "btn-anim group relative inline-flex items-center justify-center gap-2 rounded-xl font-medium whitespace-nowrap transition-[background-color,border-color,color,transform] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0d14] disabled:cursor-not-allowed disabled:opacity-55";
const variants = {
    primary: "bg-emerald-600 text-white hover:bg-emerald-500 shadow-[0_8px_22px_-14px_rgba(0,0,0,0.9)]",
    secondary: "glass text-slate-100 hover:border-white/20 hover:text-white",
    ghost: "text-slate-300 hover:bg-white/[0.06] hover:text-white",
    danger: "border border-rose-400/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20",
};
const sizes = {
    sm: "h-9 px-4 text-[13px]",
    md: "h-11 px-5 text-sm",
    lg: "h-12 px-6 text-[15px]",
};
export function Button({ variant = "primary", size = "md", className, children, ...props }) {
    return (<button className={cn(base, variants[variant], sizes[size], className)} {...props}>
      {children}
    </button>);
}
export function ButtonLink({ href, variant = "primary", size = "md", className, children, external, ...props }) {
    const classes = cn(base, variants[variant], sizes[size], className);
    if (external) {
        return (<a href={href} className={classes} target="_blank" rel="noreferrer" {...props}>
        {children}
      </a>);
    }
    return (<Link href={href} className={classes} {...props}>
      {children}
    </Link>);
}
