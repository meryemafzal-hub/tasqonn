"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { animate, motion, useInView } from "framer-motion";
import { cn } from "@/lib/utils";
const ease = [0.22, 1, 0.36, 1];
/* ---------- helpers ---------- */
function smoothPath(points) {
    if (points.length < 2)
        return "";
    let d = `M ${points[0][0]} ${points[0][1]}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i - 1] ?? points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2] ?? p2;
        const t = 0.18;
        const c1x = p1[0] + (p2[0] - p0[0]) * t;
        const c1y = p1[1] + (p2[1] - p0[1]) * t;
        const c2x = p2[0] - (p3[0] - p1[0]) * t;
        const c2y = p2[1] - (p3[1] - p1[1]) * t;
        d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`;
    }
    return d;
}
/* ---------- AnimatedNumber ---------- */
export function AnimatedNumber({ value, decimals = 0, prefix = "", suffix = "", duration = 1.4, className, }) {
    const ref = useRef(null);
    const inView = useInView(ref, { once: true, margin: "-40px" });
    const [display, setDisplay] = useState(0);
    useEffect(() => {
        if (!inView)
            return;
        const controls = animate(0, value, {
            duration,
            ease,
            onUpdate: (latest) => setDisplay(latest),
        });
        return () => controls.stop();
    }, [inView, value, duration]);
    return (<span ref={ref} className={className}>
      {prefix}
      {display.toLocaleString("en-US", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
        })}
      {suffix}
    </span>);
}
/* ---------- Sparkline ---------- */
export function Sparkline({ data, color = "#34d399", className, height = 36, }) {
    const id = useId().replace(/:/g, "");
    const width = 120;
    const max = Math.max(...data);
    const min = Math.min(...data);
    const pts = data.map((v, i) => [
        (i / (data.length - 1)) * width,
        height - 3 - ((v - min) / (max - min || 1)) * (height - 8),
    ]);
    const line = smoothPath(pts);
    const area = `${line} L ${width} ${height} L 0 ${height} Z`;
    return (<svg viewBox={`0 0 ${width} ${height}`} className={cn("w-full", className)} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22"/>
          <stop offset="100%" stopColor={color} stopOpacity="0"/>
        </linearGradient>
      </defs>
      <motion.path d={area} fill={`url(#spark-${id})`} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, delay: 0.5 }}/>
      <motion.path d={line} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.4, ease }}/>
    </svg>);
}
export function AreaLineChart({ series, labels, height = 230, unit = "h", }) {
    const id = useId().replace(/:/g, "");
    const [active, setActive] = useState(null);
    const width = 640;
    const pad = { top: 14, right: 12, bottom: 26, left: 30 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;
    const max = Math.ceil(Math.max(...series.flatMap((s) => s.data)) / 10) * 10 || 10;
    const x = (i) => pad.left + (i / (labels.length - 1)) * innerW;
    const y = (v) => pad.top + innerH - (v / max) * innerH;
    const ticks = [0, max / 2, max];
    const paths = useMemo(() => series.map((s) => {
        const pts = s.data.map((v, i) => [x(i), y(v)]);
        const line = smoothPath(pts);
        return {
            ...s,
            line,
            area: `${line} L ${x(s.data.length - 1)} ${pad.top + innerH} L ${x(0)} ${pad.top + innerH} Z`,
        };
    }), 
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, labels.length, max]);
    return (<div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" onMouseLeave={() => setActive(null)}>
        <defs>
          {paths.map((p, i) => (<linearGradient key={p.name} id={`area-${id}-${i}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={p.color} stopOpacity="0.2"/>
              <stop offset="100%" stopColor={p.color} stopOpacity="0"/>
            </linearGradient>))}
        </defs>

        {ticks.map((t) => (<g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="rgba(148,163,184,0.12)" strokeDasharray="3 5"/>
            <text x={pad.left - 8} y={y(t) + 3} textAnchor="end" className="fill-slate-500" fontSize="10">
              {t}
              {unit}
            </text>
          </g>))}
        {labels.map((l, i) => (<text key={l} x={x(i)} y={height - 6} textAnchor="middle" className="fill-slate-500" fontSize="10">
            {l}
          </text>))}

        {paths.map((p, i) => (<g key={p.name}>
            <motion.path d={p.area} fill={`url(#area-${id}-${i})`} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.6 + i * 0.15 }}/>
            <motion.path d={p.line} fill="none" stroke={p.color} strokeWidth={2} strokeLinecap="round" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.6, delay: i * 0.15, ease }}/>
          </g>))}

        {active !== null && (<g>
            <line x1={x(active)} x2={x(active)} y1={pad.top} y2={pad.top + innerH} stroke="rgba(226,232,240,0.25)"/>
            {paths.map((p) => (<circle key={p.name} cx={x(active)} cy={y(p.data[active])} r={4} fill="#0e121b" stroke={p.color} strokeWidth={2}/>))}
          </g>)}

        {labels.map((l, i) => (<rect key={`hit-${l}`} x={x(i) - innerW / (labels.length - 1) / 2} y={pad.top} width={innerW / (labels.length - 1)} height={innerH} fill="transparent" onMouseEnter={() => setActive(i)} onTouchStart={() => setActive(i)}/>))}
      </svg>

      {active !== null && (<div className="glass-strong pointer-events-none absolute top-2 z-10 min-w-[130px] rounded-lg px-3 py-2 text-[11px]" style={{
                left: `${(x(active) / width) * 100}%`,
                transform: `translateX(${active > labels.length / 2 ? "-110%" : "10%"})`,
            }}>
          <p className="mb-1 font-medium text-slate-200">{labels[active]}</p>
          {series.map((s) => (<p key={s.name} className="flex items-center justify-between gap-3 text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }}/>
                {s.name}
              </span>
              <span className="font-mono text-slate-200">
                {s.data[active]}
                {unit}
              </span>
            </p>))}
        </div>)}
    </div>);
}
export function DonutChart({ segments, size = 190, thickness = 18, centerLabel = "total", unit = "%", }) {
    const [hover, setHover] = useState(null);
    const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
    const r = (size - thickness) / 2 - 4;
    const c = 2 * Math.PI * r;
    const gap = 3;
    // Where each segment starts on the ring: the sum of the segments before it.
    const starts = segments.map((_, i) => segments.slice(0, i).reduce((sum, seg) => sum + (seg.value / total) * c, 0));
    const active = hover !== null ? segments[hover] : null;
    return (<div className="relative mx-auto" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(148,163,184,0.1)" strokeWidth={thickness}/>
        {segments.map((s, i) => {
            const len = Math.max(0, (s.value / total) * c - gap);
            const dashOffset = -starts[i];
            return (<motion.circle key={s.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeLinecap="butt" strokeDashoffset={dashOffset} initial={{ strokeDasharray: `0 ${c}` }} whileInView={{ strokeDasharray: `${len} ${c - len}` }} viewport={{ once: true }} animate={{ strokeWidth: hover === i ? thickness + 5 : thickness, opacity: hover === null || hover === i ? 1 : 0.4 }} transition={{ duration: 1.1, delay: i * 0.12, ease }} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className="cursor-pointer"/>);
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-2xl font-semibold text-white">
          {active ? Math.round((active.value / total) * 100) : Math.round(total)}
          <span className="text-sm text-slate-400">{active ? "%" : unit}</span>
        </span>
        <span className="mt-0.5 text-[10.5px] uppercase tracking-wider text-slate-500">
          {active ? active.label : centerLabel}
        </span>
      </div>
    </div>);
}
export function BarChart({ data, height = 190, unit = "" }) {
    const [hover, setHover] = useState(null);
    const max = Math.max(...data.map((d) => d.values.reduce((s, v) => s + v.value, 0))) || 1;
    return (<div className="relative">
      <div className="flex items-end gap-2.5 sm:gap-3.5" style={{ height }}>
        {data.map((d, i) => {
            const total = d.values.reduce((s, v) => s + v.value, 0);
            return (<div key={d.label} className="relative flex h-full flex-1 flex-col justify-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              {hover === i && (<div className="glass-strong absolute bottom-full left-1/2 z-10 mb-2 w-max -translate-x-1/2 rounded-lg px-2.5 py-1.5 text-[10.5px]">
                  <p className="font-medium text-slate-200">{d.label}</p>
                  {d.values.map((v) => (<p key={v.key} className="flex items-center gap-1.5 text-slate-400">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: v.color }}/>
                      {v.key}: <span className="font-mono text-slate-200">{v.value}{unit}</span>
                    </p>))}
                </div>)}
              <motion.div className={cn("flex w-full flex-col-reverse overflow-hidden rounded-t-md transition-opacity", hover !== null && hover !== i && "opacity-45")} initial={{ height: 0 }} whileInView={{ height: `${(total / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.9, delay: i * 0.07, ease }}>
                {d.values.map((v) => (<div key={v.key} style={{ height: `${(v.value / (total || 1)) * 100}%`, background: v.color }}/>))}
              </motion.div>
            </div>);
        })}
      </div>
      <div className="mt-2 flex gap-2.5 sm:gap-3.5">
        {data.map((d) => (<span key={d.label} className="flex-1 truncate text-center text-[10px] text-slate-500">
            {d.label}
          </span>))}
      </div>
    </div>);
}
/* ---------- RadialGauge ---------- */
export function RadialGauge({ value, label, color = "#34d399", size = 96, }) {
    const stroke = 8;
    const r = (size - stroke) / 2;
    return (<div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth={stroke}/>
          <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" initial={{ pathLength: 0 }} whileInView={{ pathLength: value / 100 }} viewport={{ once: true }} transition={{ duration: 1.4, ease }}/>
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <AnimatedNumber value={value} suffix="%" className="font-mono text-lg font-semibold text-white"/>
        </div>
      </div>
      <span className="text-center text-[11px] leading-tight text-slate-400">{label}</span>
    </div>);
}
