import { Sparkline } from "@/components/charts/charts";

const NO_DATA = [0, 0, 0, 0, 0, 0, 0];

// Small chart under a dashboard number: one value per day for the last 7 days,
// taken from the `trends` the API returns. `label` says what is being counted.
export default function WeekTrend({ data = NO_DATA, color, label }) {
  return (
    <div className="mt-3">
      <Sparkline data={data} color={color} className="h-8" height={32} />
      <p className="mt-1 text-[10.5px] text-slate-500">{label} per day, last 7 days</p>
    </div>
  );
}
