import { Skeleton } from "@/components/ui/skeleton";

const BAR_HEIGHTS = ["45%", "70%", "35%", "85%", "55%", "60%"];

// Mirrors the HoursChart card (glass, p-5, ~280px chart height).
export default function HoursChartSkeleton() {
  return (
    <div className="glass flex h-full flex-col rounded-2xl p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <Skeleton className="h-4 w-44" />
          <Skeleton className="mt-1.5 h-3 w-32" />
        </div>
        <Skeleton className="h-8 w-44 rounded-lg" />
      </div>

      <div className="flex h-[280px] items-end gap-3 border-b border-border/60 px-2 pb-0">
        {BAR_HEIGHTS.map((h, i) => (
          <div key={i} className="flex flex-1 items-end">
            <Skeleton className="w-full rounded-t-md" style={{ height: h }} />
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-center gap-4">
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-3 w-14" />
        <Skeleton className="h-3 w-12" />
      </div>
    </div>
  );
}
