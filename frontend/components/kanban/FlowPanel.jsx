"use client";

import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

import api from "@/lib/api";
import { STATUS_META, fmtDuration } from "@/lib/ui";

// Chart colour for a single series (validated categorical slot 1, dark surface).
const BAR_COLOR = "#338ced";

const TOOLTIP_STYLE = {
  backgroundColor: "#0c1018",
  borderColor: "rgba(255,255,255,0.1)",
  borderRadius: 8,
  fontSize: 12,
};

function StatTile({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

// Cycle time, lead time and where work waits. Everyone in the team can see it.
export default function FlowPanel({ projectId, onTaskClick }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .get(`/flow/project/${projectId}`)
      .then(({ data }) => setData(data))
      .catch(() => setError("Couldn't load flow metrics."));
  }, [projectId]);

  if (error) return <p className="text-sm text-rose-300">{error}</p>;
  if (!data) return <p className="text-sm text-slate-400">Loading flow metrics…</p>;

  const s = data.summary;
  const columnData = ["TODO", "IN_PROGRESS", "IN_REVIEW"].map((status) => ({
    column: STATUS_META[status].label,
    hours: s.avgHoursInStatus[status] ?? 0,
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile label="Avg lead time" value={fmtDuration(s.avgLeadHours)} hint="Created → Done" />
        <StatTile label="Avg cycle time" value={fmtDuration(s.avgCycleHours)} hint="Work started → Done" />
        <StatTile
          label="Tasks measured"
          value={`${s.tasksMeasured} / ${s.tasksTotal}`}
          hint={`${s.tasksFinished} finished. Tasks created before history was recorded are left out.`}
        />
      </div>

      <div className="glass rounded-2xl p-5">
        <h2 className="font-semibold text-white">Average time in each column</h2>
        <p className="text-xs text-slate-400">The tallest bar is where work waits longest.</p>
        <div className="mt-4 h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={columnData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
              <XAxis dataKey="column" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} unit="h" />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                cursor={{ fill: "rgba(255,255,255,0.04)" }}
                formatter={(value) => [fmtDuration(value), "Average"]}
              />
              <Bar dataKey="hours" fill={BAR_COLOR} radius={[4, 4, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="glass rounded-2xl p-5">
        <h2 className="font-semibold text-white">Waiting longest in their column</h2>
        {s.stuck.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">No open tasks with a recorded history yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {s.stuck.map((t) => (
              <li key={t.taskId}>
                <button
                  onClick={() => onTaskClick?.({ id: t.taskId, title: t.title })}
                  className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] p-3 text-left hover:bg-white/[0.05]"
                >
                  <span className="truncate text-sm text-white">
                    #{t.taskId} {t.title}
                  </span>
                  <span className="shrink-0 pl-3 font-mono text-xs text-slate-300">
                    {fmtDuration(t.hours)} in {STATUS_META[t.status].label}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
