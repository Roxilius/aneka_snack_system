import { RefreshCw } from "lucide-react";

/** Skeleton laporan FOC — shell instan (KPI, bar filter, daftar), hanya nilainya jadi balok. */
export function FocReportSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-live="polite">
      <p className="flex items-center gap-1.5 text-[0.7rem] text-hint">
        <RefreshCw className="size-3 animate-spin text-primary" />
        Memuat laporan…
      </p>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-lg border border-border bg-card p-4">
            <span className="block h-2.5 w-24 rounded-sm bg-muted" />
            <span className="mt-3 block h-5 w-32 animate-pulse rounded-sm bg-muted motion-reduce:animate-none" />
            <span className="mt-2.5 block h-2 w-full rounded-sm bg-muted" />
          </div>
        ))}
      </div>

      <div className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-8 rounded-md bg-muted" />
        ))}
      </div>

      <ul className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
        {Array.from({ length: 6 }, (_, i) => (
          <li
            key={i}
            className="flex items-center gap-4 border-b border-muted px-4 py-3.5 last:border-b-0"
          >
            <span className="flex-1">
              <span className="block h-2.5 w-1/3 animate-pulse rounded-sm bg-muted motion-reduce:animate-none" />
              <span className="mt-2 block h-2 w-1/2 rounded-sm bg-muted" />
            </span>
            <span className="h-2.5 w-16 shrink-0 rounded-sm bg-muted" />
          </li>
        ))}
      </ul>
    </div>
  );
}
