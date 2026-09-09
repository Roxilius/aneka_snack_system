import { Skeleton } from "@/components/ui/skeleton";

/** Kerangka daftar peran — 3 baris, jumlah yang memang selalu segitu di seed. */
export function RolesSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat daftar peran"
      className="flex flex-col gap-3"
    >
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 rounded-lg border border-border bg-card p-4"
        >
          <div className="min-w-0 flex-1">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mt-2 h-3 w-56" />
          </div>
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Kerangka penyunting izin — beberapa grup, tiap grup beberapa baris centang. */
export function RoleDetailSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat izin peran"
      className="flex flex-col gap-4"
    >
      <Skeleton className="h-16 rounded-lg" />
      {Array.from({ length: 3 }).map((_, group) => (
        <div key={group} className="rounded-lg border border-border bg-card p-4">
          <Skeleton className="h-4 w-32" />
          <div className="mt-3 flex flex-col gap-3">
            {Array.from({ length: 4 }).map((_, row) => (
              <div key={row} className="flex items-center gap-3">
                <Skeleton className="size-4 rounded" />
                <Skeleton className="h-3 flex-1 max-w-72" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
