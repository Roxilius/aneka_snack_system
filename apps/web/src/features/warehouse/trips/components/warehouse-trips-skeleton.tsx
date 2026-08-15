import { Skeleton } from "@/components/ui/skeleton";

/**
 * Kerangka daftar trip gudang. Punya sendiri, BUKAN memakai milik `owner/trips`:
 * bentuk daftarnya memang berbeda (kartu dua kolom, tanpa tabel), dan meminjam kerangka
 * layar lain membuat pergeseran tata letak begitu isinya tiba.
 */
export function WarehouseTripsSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat daftar trip"
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-9 w-64" />
      </div>
      <ul className="grid gap-2 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <li key={i} className="rounded-lg border border-border bg-card p-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-2 h-3 w-32" />
            <Skeleton className="mt-3 h-5 w-24 rounded-full" />
          </li>
        ))}
      </ul>
    </div>
  );
}
