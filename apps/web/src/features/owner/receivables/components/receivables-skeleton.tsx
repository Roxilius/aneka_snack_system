import { Skeleton } from "@/components/ui/skeleton";

/**
 * Kerangka daftar Piutang. Muncul di SETIAP perubahan saringan, bukan hanya muat pertama
 * (halaman memasang `key` berisi seluruh query pada `Suspense`).
 *
 * Bentuknya sengaja meniru susunan layar yang akan menggantikannya — toolbar, dua kartu
 * KPI, empat kartu bucket, lalu tabel/kartu. Kerangka yang tak sebangun membuat isi
 * melompat begitu data tiba, dan pada layar berisi deretan angka uang lompatan itu
 * memindahkan baris yang sedang dibaca.
 */
export function ReceivablesSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat daftar piutang"
      className="flex flex-col gap-4"
    >
      {/* Toolbar: jumlah + tab status + tiga saringan */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-9 w-full max-w-md" />
        <div className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-9" />
          <Skeleton className="h-9" />
          <Skeleton className="h-9" />
        </div>
      </div>

      {/* Rekap: dua KPI + empat bucket */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>

      {/* ≥1024px — kerangka tabel */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Skeleton className="h-10 rounded-none" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-border px-4 py-3.5">
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-5 w-28 rounded-full" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>

      {/* <1024px — kerangka kartu */}
      <ul className="flex flex-col gap-2 lg:hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <li key={i} className="rounded-lg border border-border bg-card p-3">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="mt-3 h-6 w-1/2" />
            <Skeleton className="mt-2 h-3 w-3/4" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Kerangka SATU kartu halaman detail — dipakai per-`Suspense`, bukan satu untuk semua.
 *
 * Halaman detail merakit dua sumber yang berdiri sendiri (`/receivables?outletId=` dan
 * `/invoices`), dan satu kerangka besar untuk keduanya berarti kartu yang sudah siap ikut
 * tertahan oleh kartu yang lambat.
 */
export function ReceivableCardSkeleton({
  rows = 3,
  label = "Memuat",
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-busy
      aria-label={label}
      className="rounded-lg border border-border bg-card p-4"
    >
      <Skeleton className="h-4 w-40" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="mt-3 h-3 w-full" />
      ))}
    </div>
  );
}
