import { Skeleton } from "@/components/ui/skeleton";

/** Rangka daftar audit selama Suspense — tinggi barisnya menyamai tabel sesungguhnya. */
export function AuditLogsSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <Skeleton className="h-4 w-72" />
      <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-9 w-full" />
        ))}
      </div>
    </div>
  );
}
