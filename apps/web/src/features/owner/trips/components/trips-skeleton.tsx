import { Skeleton } from "@/components/ui/skeleton";

/** Kerangka daftar trip. Muncul di SETIAP perubahan filter, bukan hanya muat pertama. */
export function TripsSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat daftar trip"
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-8 w-28" />
      </div>
      <div className="flex flex-col gap-2 lg:flex-row">
        <Skeleton className="h-9 flex-1 lg:max-w-xs" />
        <Skeleton className="h-9 lg:w-72" />
      </div>

      {/* ≥1024px — kerangka tabel */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Skeleton className="h-10 rounded-none" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-border px-4 py-3.5">
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-5 w-24 rounded-full" />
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

/** Kerangka satu kartu di halaman detail — dipakai per-Suspense, bukan satu untuk semua. */
export function TripCardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div
      role="status"
      aria-busy
      aria-label="Memuat"
      className="rounded-lg border border-border bg-card p-4"
    >
      <Skeleton className="h-4 w-32" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className="mt-3 h-3 w-full" />
      ))}
    </div>
  );
}

/** Kerangka deret KPI di halaman detail. */
export function TripKpiSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-label="Memuat ringkasan trip"
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-lg border border-border bg-card p-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-6 w-32" />
        </div>
      ))}
    </div>
  );
}

/** Kerangka header detail trip. */
export function TripDetailSkeleton() {
  return (
    <div role="status" aria-busy aria-label="Memuat trip" className="flex flex-col gap-4">
      <div className="rounded-lg border border-border bg-card p-4">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="mt-3 h-4 w-72" />
      </div>
      <TripKpiSkeleton />
    </div>
  );
}
