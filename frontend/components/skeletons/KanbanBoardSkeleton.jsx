import { Skeleton } from "@/components/ui/skeleton";
import TaskCardSkeleton from "@/components/skeletons/TaskCardSkeleton";

const COLUMNS = [3, 2, 2, 3]; // cards per column to roughly match a real board

// Mirrors the Kanban board (4 columns, min-h-[70vh]).
export default function KanbanBoardSkeleton() {
  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {COLUMNS.map((count, i) => (
        <div key={i} className="flex w-72 shrink-0 flex-col sm:w-auto sm:flex-1">
          <div className="mb-2 flex items-center gap-2 px-1 py-1.5">
            <Skeleton className="h-2 w-2 rounded-full" />
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-5 rounded-full" />
          </div>
          <div className="flex min-h-[70vh] flex-col gap-2.5 rounded-2xl bg-foreground/[0.015] p-2.5">
            {Array.from({ length: count }).map((_, j) => (
              <TaskCardSkeleton key={j} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
