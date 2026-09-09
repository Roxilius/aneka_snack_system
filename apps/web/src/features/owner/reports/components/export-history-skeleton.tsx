import { RefreshCw } from "lucide-react";

/**
 * Skeleton riwayat ekspor — shell instan (kepala + baris tabel), hanya nilainya jadi balok.
 *
 * Enam baris, bukan sepuluh (ukuran halamannya): skeleton yang lebih tinggi daripada isi
 * yang biasanya datang membuat halaman menyusut begitu datanya masuk, dan pergeseran itu
 * terjadi tepat saat mata pembaca sudah turun ke bawah.
 */
export function ExportHistorySkeleton() {
  return (
    <section
      className="rounded-lg border border-border bg-card"
      aria-busy="true"
      aria-live="polite"
    >
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-medium">Riwayat ekspor</h2>
          <p className="mt-1 flex items-center gap-1.5 text-[0.7rem] text-hint">
            <RefreshCw className="size-3 animate-spin text-primary" />
            Memuat riwayat…
          </p>
        </div>
      </header>

      <ul className="flex flex-col">
        {Array.from({ length: 6 }, (_, i) => (
          <li
            key={i}
            className="flex items-center gap-4 border-b border-muted px-4 py-3.5 last:border-b-0"
          >
            <span className="flex-1">
              <span className="block h-2.5 w-1/4 animate-pulse rounded-sm bg-muted motion-reduce:animate-none" />
              <span className="mt-2 block h-2 w-2/5 rounded-sm bg-muted" />
            </span>
            <span className="h-5 w-24 shrink-0 rounded-full bg-muted" />
            <span className="h-2.5 w-16 shrink-0 rounded-sm bg-muted" />
          </li>
        ))}
      </ul>
    </section>
  );
}
