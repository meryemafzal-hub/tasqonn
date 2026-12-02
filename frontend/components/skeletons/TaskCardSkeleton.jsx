import { Skeleton } from "@/components/ui/skeleton";

// Mirrors a single Kanban TaskCard (glass, rounded-xl, p-4).
export default function TaskCardSkeleton() {
  return (
    <div className="glass rounded-xl p-4">
      <Skeleton className="h-4 w-4/5" />
      <div className="mt-3 flex items-center justify-between">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-6 w-6 rounded-full" />
      </div>
    </div>
  );
}
