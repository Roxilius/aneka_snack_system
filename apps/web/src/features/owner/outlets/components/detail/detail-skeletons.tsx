import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Kerangka PER-KARTU, bukan satu untuk seluruh halaman: halaman detail merakit enam
 * sumber, dan kerangka bersama membuat kartu paling lambat menahan judul yang sudah
 * siap (pola `products/components/detail/detail-skeletons.tsx`).
 */
export function OutletKpiSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat ringkasan outlet"
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <Card key={i}>
          <CardContent className="p-3 sm:p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2 h-6 w-28" />
            <Skeleton className="mt-1.5 h-3 w-20" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function OutletCardSkeleton({
  rows = 3,
  label,
}: {
  rows?: number;
  label: string;
}) {
  return (
    <Card role="status" aria-busy aria-live="polite" aria-label={label}>
      <CardContent className="space-y-3 p-4">
        <Skeleton className="h-5 w-40" />
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-3">
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
