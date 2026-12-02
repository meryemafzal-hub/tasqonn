import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the Active Anomalies panel (glass, p-5, list of rows).
export default function AnomaliesPanelSkeleton() {
  return (
    <div className="glass flex h-full min-w-0 flex-col rounded-2xl p-5">
      <div className="mb-4 flex items-center gap-2">
        <Skeleton className="h-4 w-4 rounded" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="flex flex-col gap-2.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border border-border/60 p-3">
            <div className="flex items-start gap-2.5">
              <Skeleton className="mt-1.5 h-2 w-2 rounded-full" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="mt-1.5 h-3 w-20" />
                <Skeleton className="mt-1.5 h-3 w-full max-w-[180px]" />
              </div>
              <Skeleton className="h-5 w-14 rounded-full" />
            </div>
            <div className="mt-2 flex items-center justify-between pl-4.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-7 w-16 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
