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
      <div className="rounded-lg border border-border bg-card p-3">
        <Skeleton className="h-8 w-48" />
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

/**
 * Kerangka halaman RINCIAN satu kiriman.
 *
 * Terpisah dari kerangka daftar dan bukan sekadar dipakai ulang: bentuknya berbeda
 * (satu blok meta + dua bagian tabel, bukan grid kartu), dan kerangka yang bentuknya
 * meleset dari isi aslinya membuat halaman melompat begitu datanya tiba.
 */
export function CargoDetailSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat rincian kiriman cargo"
      className="flex flex-col gap-4"
    >
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-3">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-5 w-28 rounded-full" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      </div>
      {Array.from({ length: 2 }).map((_, section) => (
        <div key={section} className="rounded-lg border border-border bg-card p-4">
          <Skeleton className="h-4 w-32" />
          <div className="mt-3 flex flex-col gap-2">
            {Array.from({ length: 3 }).map((_, row) => (
              <Skeleton key={row} className="h-10 w-full" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
