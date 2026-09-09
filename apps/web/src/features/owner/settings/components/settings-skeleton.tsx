import { Skeleton } from "@/components/ui/skeleton";

/** Kerangka layar Pengaturan — tiga kartu kategori sebagaimana bentuk seed-nya. */
export function SettingsSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat pengaturan"
      className="flex flex-col gap-4"
    >
      {Array.from({ length: 3 }).map((_, group) => (
        <div key={group} className="rounded-lg border border-border bg-card p-4 lg:p-5">
          <Skeleton className="h-5 w-40" />
          <div className="mt-4 flex flex-col gap-5">
            {Array.from({ length: 3 }).map((_, row) => (
              <div key={row} className="flex flex-col gap-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-9 w-full max-w-md" />
                <Skeleton className="h-3 w-64" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
