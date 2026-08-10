import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Kerangka per-KARTU, bukan satu kerangka untuk seluruh halaman.
 *
 * Halaman detail merakit lima sumber terpisah; bila semuanya menunggu satu kerangka
 * bersama, kartu paling lambat menahan judul dan harga yang sebenarnya sudah siap.
 */
/** Kerangka banner peringatan + baris KPI — keduanya menunggu sumber yang sama. */
export function SummarySkeleton() {
  return (
    <div role="status" aria-busy aria-live="polite" aria-label="Memuat ringkasan produk" className="flex flex-col gap-4">
      <Skeleton className="h-20 rounded-lg sm:h-[4.5rem]" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="space-y-2 p-3 sm:p-4">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-3 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function DetailCardSkeleton({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <Card role="status" aria-busy aria-live="polite" aria-label={label}>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <Skeleton className="h-4 w-12" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
