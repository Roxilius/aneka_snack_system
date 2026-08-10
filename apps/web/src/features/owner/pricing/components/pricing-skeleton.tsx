import { Skeleton } from "@/components/ui/skeleton";

/** Kerangka daftar price code. Muncul di setiap perubahan pencarian, bukan hanya muat pertama. */
export function PricingSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat daftar price code"
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-8 w-36" />
      </div>
      <Skeleton className="h-9 w-full" />

      {/* ≥1024px — kerangka tabel */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Skeleton className="h-10 rounded-none" />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-border px-4 py-3.5">
            <Skeleton className="h-5 w-12 rounded-full" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>

      {/* <1024px — kerangka kartu */}
      <ul className="grid gap-2 sm:grid-cols-2 lg:hidden">
        {Array.from({ length: 3 }).map((_, i) => (
          <li key={i} className="rounded-lg border border-border bg-card p-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-3 h-3 w-full" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Kerangka halaman detail: kepala + tabel harga. */
export function PriceCodeDetailSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat harga price code"
      className="flex flex-col gap-4"
    >
      <Skeleton className="h-4 w-28" />
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-8 w-32" />
      </div>

      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Skeleton className="h-10 rounded-none" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-border px-4 py-3.5">
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-36" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>

      <ul className="flex flex-col gap-2 lg:hidden">
        {Array.from({ length: 5 }).map((_, i) => (
          <li key={i} className="rounded-lg border border-border bg-card p-3">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="mt-2 h-3 w-32" />
            <Skeleton className="mt-3 h-9 w-full" />
          </li>
        ))}
      </ul>
    </div>
  );
}
