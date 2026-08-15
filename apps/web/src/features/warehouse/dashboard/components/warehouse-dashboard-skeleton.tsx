import { RefreshCw } from "lucide-react";

/**
 * Skeleton dashboard gudang. Aturannya sama dengan §14.1: shell + judul kartu render
 * instan, hanya nilainya yang jadi balok, dan tinggi baloknya menyamai isi aslinya
 * supaya tidak ada layout shift saat data tiba.
 */
export function WarehouseDashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-live="polite">
      <p className="flex items-center gap-1.5 text-[0.7rem] text-hint">
        <RefreshCw className="size-3 animate-spin text-primary" />
        Memuat data…
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {["Produk Aktif", "Nilai Stok Gudang"].map((label) => (
          <div key={label} className="flex flex-col rounded-lg border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <span className="text-[0.8rem] font-medium text-muted-foreground">{label}</span>
              <span className="size-7 rounded-md bg-muted" />
            </div>
            <Bar className="mt-2.5 h-7 w-3/4" shimmer />
            <Bar className="mt-2 h-2.5 w-1/2" />
          </div>
        ))}

        <div className="flex flex-col rounded-lg border border-border bg-card p-4 sm:col-span-2">
          <span className="text-[0.8rem] font-medium text-muted-foreground">Mutasi Hari Ini</span>
          <div className="mt-2.5 grid grid-cols-3 gap-3">
            {["Masuk", "Keluar", "Penyesuaian"].map((label) => (
              <div key={label} className="flex flex-col gap-1">
                <span className="text-[0.7rem] text-hint">{label}</span>
                <Bar className="h-7 w-10" shimmer />
              </div>
            ))}
          </div>
          <Bar className="mt-3 h-2.5 w-3/4" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.55fr]">
        <PanelSkeleton title="Stok Menipis" rows={3} />
        <PanelSkeleton title="Mutasi Terakhir" rows={5} wide />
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
            <Bar className="h-2.5 flex-1" />
            {wide ? <Bar className="h-2.5 w-12 shrink-0" /> : null}
            <Bar className="h-2.5 w-14 shrink-0" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Balok skeleton — `animate-pulse` bawaan Tailwind, dihentikan oleh `motion-reduce`. */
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
