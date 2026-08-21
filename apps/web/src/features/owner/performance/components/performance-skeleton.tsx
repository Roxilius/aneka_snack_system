import { Skeleton } from "@/components/ui/skeleton";

/**
 * Kerangka layar Performance. Muncul di SETIAP perubahan periode maupun urutan, bukan
 * hanya muat pertama (halaman memasang `key` berisi seluruh query pada `Suspense`).
 *
 * Bentuknya meniru susunan yang akan menggantikannya — toolbar, empat KPI, dua KPI,
 * grafik, lalu tabel. Kerangka yang tak sebangun membuat isi melompat begitu data tiba,
 * dan pada layar berisi deretan angka uang lompatan itu memindahkan baris yang sedang
 * dibaca.
 */
export function PerformanceSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat peringkat sales"
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Skeleton className="h-10 w-full max-w-xs" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-9 w-36" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>

      <Skeleton className="h-72" />

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Skeleton className="h-11 rounded-none" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-border px-4 py-3.5">
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-14" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-14" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Kerangka halaman rincian satu sales — KPI, daftar trip, lalu tiga daftar dokumen. */
export function PerformanceDetailSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat rincian sales"
      className="flex flex-col gap-5"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-40" />
      <Skeleton className="h-56" />
      <Skeleton className="h-56" />
    </div>
  );
}
