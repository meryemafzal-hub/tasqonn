import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the 4 stat cards in SupervisorDashboard (glass, p-5).
export default function DashboardStatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="glass rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <Skeleton className="h-5 w-10 rounded-full" />
          </div>
          <Skeleton className="mt-4 h-3 w-24" />
          <Skeleton className="mt-2 h-8 w-12" />
        </div>
      ))}
    </div>
  );
}
