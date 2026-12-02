import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the Task Detail dialog body (two-column: content + meta sidebar).
export default function TaskDetailSkeleton() {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      <div className="grid min-w-0 gap-6 md:col-span-2">
        <section>
          <Skeleton className="mb-3 h-3 w-24" />
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="mt-2 h-3.5 w-3/4" />
        </section>
        <section>
          <Skeleton className="mb-3 h-3 w-24" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </section>
        <section>
          <Skeleton className="mb-3 h-3 w-24" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </section>
      </div>

      <aside className="grid h-fit gap-4 rounded-xl border border-border/60 p-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i}>
            <Skeleton className="mb-1.5 h-3 w-16" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </aside>
    </div>
  );
}
