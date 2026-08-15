import { Skeleton } from "@/components/ui/skeleton";

/** Kerangka daftar kiriman cargo. */
export function CargoSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat daftar kiriman cargo"
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-8 w-28" />
      </div>
      <ul className="grid gap-2 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <li key={i} className="rounded-lg border border-border bg-card p-3">
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-5 w-28 rounded-full" />
            </div>
            <Skeleton className="mt-2 h-3 w-48" />
            <Skeleton className="mt-2 h-3 w-32" />
          </li>
        ))}
      </ul>
    </div>
  );
}
