import { RefreshCw } from "lucide-react";

/** Skeleton daftar opname — shell instan, hanya nilainya jadi balok. */
export function OpnamesSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-live="polite">
      <p className="flex items-center gap-1.5 text-[0.7rem] text-hint">
        <RefreshCw className="size-3 animate-spin text-primary" />
        Memuat data…
      </p>

      <ul className="flex flex-col gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i} className="rounded-lg border border-border bg-card p-3">
            <div className="flex items-start justify-between gap-3">
              <span className="flex-1">
                <span className="block h-3 w-1/3 animate-pulse rounded-sm bg-muted motion-reduce:animate-none" />
                <span className="mt-2 block h-2 w-1/2 rounded-sm bg-muted" />
              </span>
              <span className="h-5 w-20 shrink-0 rounded-full bg-muted" />
            </div>
            <span className="mt-3 block h-2 w-2/5 rounded-sm bg-muted" />
          </li>
        ))}
      </ul>
    </div>
  );
}
