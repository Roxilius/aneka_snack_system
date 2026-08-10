import { Skeleton } from "@/components/ui/skeleton";

/** Kerangka daftar produk. Muncul di SETIAP perubahan filter, bukan hanya muat pertama. */
export function ProductsSkeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      aria-label="Memuat daftar produk"
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-3">
        <Skeleton className="h-5 w-32" />
        <div className="flex flex-col gap-2 lg:flex-row">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="h-10 lg:w-52" />
          <Skeleton className="h-10 lg:w-48" />
        </div>
      </div>

      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Skeleton className="h-10 rounded-none" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-border px-4 py-3.5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2 lg:hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-lg border border-border bg-card p-3">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="mt-2 h-3 w-1/3" />
            <Skeleton className="mt-3 h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
