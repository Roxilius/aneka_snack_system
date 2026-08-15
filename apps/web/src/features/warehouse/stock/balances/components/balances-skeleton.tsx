import { RefreshCw } from "lucide-react";

/** Skeleton saldo stok — shell instan, hanya nilainya jadi balok. */
export function BalancesSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-live="polite">
      <p className="flex items-center gap-1.5 text-[0.7rem] text-hint">
        <RefreshCw className="size-3 animate-spin text-primary" />
        Memuat data…
      </p>

      <div className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <span key={i} className="h-8 rounded-md bg-muted" />
        ))}
      </div>

      <ul className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
        {Array.from({ length: 8 }, (_, i) => (
          <li
            key={i}
            className="flex items-center gap-4 border-b border-muted px-4 py-3.5 last:border-b-0"
          >
            <span className="flex-1">
              <span className="block h-2.5 w-2/5 animate-pulse rounded-sm bg-muted motion-reduce:animate-none" />
              <span className="mt-2 block h-2 w-1/4 rounded-sm bg-muted" />
            </span>
            <span className="h-5 w-14 shrink-0 rounded-full bg-muted" />
            <span className="h-2.5 w-10 shrink-0 rounded-sm bg-muted" />
          </li>
        ))}
      </ul>
    </div>
  );
}
