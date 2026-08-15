import { Skeleton } from "@/components/ui/skeleton";

/** Kerangka kotak masuk top-up. */
export function TopupSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat permintaan top-up"
      className="flex flex-col gap-4"
    >
      <Skeleton className="h-14 rounded-lg" />
      <ul className="grid gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <li key={i} className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
            <Skeleton className="mt-3 h-3 w-full" />
            <Skeleton className="mt-2 h-3 w-2/3" />
          </li>
        ))}
      </ul>
    </div>
  );
}
