import { RefreshCw } from "lucide-react";

/**
 * Skeleton dashboard. Aturannya: shell + judul kartu render instan, hanya sembilan
 * nilai dari §14.1 yang jadi balok — tinggi baloknya sama dengan isi aslinya supaya
 * tidak ada layout shift saat data tiba.
 */
export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-live="polite">
      <p className="flex items-center gap-1.5 text-[0.7rem] text-hint">
        <RefreshCw className="size-3 animate-spin text-primary" />
        Memuat data…
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {["Total Penjualan", "Total Piutang", "Kas Belum Disetor", "Trip Aktif"].map((label) => (
          <div key={label} className="flex flex-col rounded-lg border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <span className="text-[0.8rem] font-medium text-muted-foreground">{label}</span>
              <span className="size-7 rounded-md bg-muted" />
            </div>
            <Bar className="mt-2.5 h-7 w-3/4" shimmer />
            <Bar className="mt-2 h-2.5 w-1/2" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section className="flex flex-col rounded-lg border border-border bg-card p-4 sm:p-5">
          <h2 className="font-display text-sm font-semibold">Tren Penjualan</h2>
          <p className="mt-0.5 text-xs text-hint">30 hari terakhir</p>
          <Bar className="mt-4 h-44 w-full rounded-md" shimmer />
        </section>
        <section className="flex flex-col rounded-lg border border-border bg-card p-4 sm:p-5">
          <h2 className="font-display text-sm font-semibold">Produk Terlaris</h2>
          <p className="mt-0.5 text-xs text-hint">Berdasarkan nilai penjualan</p>
          <ul className="mt-4 flex flex-col gap-3.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <li key={i} className="flex flex-col gap-1.5">
                <div className="flex justify-between gap-3">
                  <Bar className="h-2.5 w-1/2" />
                  <Bar className="h-2.5 w-16" />
                </div>
                <Bar className="h-1.5 w-full rounded-full" shimmer />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.55fr]">
        <PanelSkeleton title="Stok Menipis" rows={3} />
        <PanelSkeleton title="Transaksi Terbaru" rows={4} wide />
      </div>
    </div>
  );
}

function PanelSkeleton({ title, rows, wide }: { title: string; rows: number; wide?: boolean }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <h2 className="font-display text-sm font-semibold">{title}</h2>
        <Bar className="h-2.5 w-20" />
      </div>
      <ul className="flex flex-col">
        {Array.from({ length: rows }, (_, i) => (
          <li
            key={i}
            className="flex items-center gap-4 border-b border-muted px-4 py-3.5 last:border-b-0"
          >
            {wide ? <Bar className="h-2.5 w-32 shrink-0" /> : null}
            <Bar className="h-2.5 flex-1" />
            <Bar className="h-2.5 w-16 shrink-0" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Balok skeleton. `shimmer` memakai animasi Tailwind `animate-pulse` (bukan keyframe
 * kustom) supaya tidak menambah CSS global; `motion-reduce` menghentikannya.
 */
function Bar({ className, shimmer }: { className?: string; shimmer?: boolean }) {
  return (
    <span
      className={[
        "block rounded-sm bg-muted",
        shimmer ? "animate-pulse motion-reduce:animate-none" : "",
        className ?? "",
      ]
        .join(" ")
        .trim()}
    />
  );
}
