import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the team cards in TeamsSection (glass, rounded-2xl, p-5).
export default function TeamsGridSkeleton({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <Skeleton className="h-9 w-9 rounded-lg" />
          </div>
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-2 h-3 w-40" />
          <div className="mt-3 flex gap-4">
            <Skeleton className="h-3 w-8" />
            <Skeleton className="h-3 w-8" />
          </div>
        </div>
      ))}
    </div>
  );
}
