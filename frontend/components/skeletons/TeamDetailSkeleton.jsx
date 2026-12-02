import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the team detail page: header + members list + projects grid.
export default function TeamDetailSkeleton() {
  return (
    <div>
      <div className="mb-8">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="mt-2 h-4 w-72" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Members */}
        <section>
          <Skeleton className="mb-3 h-5 w-32" />
          <div className="glass grid gap-1 rounded-2xl p-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between gap-2 px-2.5 py-2">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div>
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="mt-1.5 h-3 w-32" />
                  </div>
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </section>

        {/* Projects */}
        <section className="lg:col-span-2">
          <Skeleton className="mb-3 h-5 w-32" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="glass rounded-2xl p-5">
                <Skeleton className="mb-3 h-9 w-9 rounded-lg" />
                <Skeleton className="h-4 w-28" />
                <Skeleton className="mt-2 h-3 w-40" />
                <Skeleton className="mt-3 h-3 w-16" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
