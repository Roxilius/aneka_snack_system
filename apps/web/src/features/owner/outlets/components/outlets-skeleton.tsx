import { Skeleton } from "@/components/ui/skeleton";

/** Kerangka daftar outlet. Muncul di setiap perubahan filter, bukan hanya muat pertama. */
export function OutletsSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat daftar outlet"
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-8 w-32" />
      </div>
      <div className="flex flex-col gap-2 lg:flex-row">
        <Skeleton className="h-9 flex-1" />
        <Skeleton className="h-9 lg:w-52" />
        <Skeleton className="h-9 lg:w-64" />
      </div>

      {/* ≥1024px — kerangka tabel */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Skeleton className="h-10 rounded-none" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-border px-4 py-3.5">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        ))}
      </div>

      {/* <1024px — kerangka kartu */}
      <ul className="grid gap-2 sm:grid-cols-2 lg:hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <li key={i} className="rounded-lg border border-border bg-card p-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-2 h-3 w-28" />
            <Skeleton className="mt-3 h-3 w-full" />
          </li>
        ))}
      </ul>
    </div>
  );
}
