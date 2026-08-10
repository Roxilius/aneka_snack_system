import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import type { ProductForecast } from "@anekasnack/types";
import { formatNumber } from "@anekasnack/format";
import { Button } from "@/components/ui/button";

/**
 * Baris peringatan + tindakan, di paling atas.
 *
 * Sengaja RINGKAS: satu kalimat sebab, satu baris angka pendukung, satu tombol. Ia berada
 * di atas KPI karena inilah satu-satunya bagian halaman yang menjawab "lalu saya harus
 * apa?" — sisanya menjawab "berapa".
 *
 * Sifatnya ANJURAN, jadi pemanggilnya menghilangkan banner ini bila datanya tak ada
 * (endpoint forecast belum ada di backend) alih-alih menampilkan kartu gagal-muat.
 * Kartu stok, harga, pergerakan, dan batch berbeda — ketiadaannya di sana adalah
 * kegagalan yang harus dilaporkan.
 */
export function ProductForecastBanner({
  forecast,
  lowStockThreshold,
  unit,
}: {
  forecast: ProductForecast;
  lowStockThreshold: number;
  unit: string;
}) {
  const suggestion = forecast.reorderSuggestion;
  // Laju jual nol berarti belum ada yang bisa diramalkan — bukan "habis hari ini".
  const measurable = forecast.movingAverage30 > 0;
  const days = forecast.estimatedDaysCover;

  return (
    <section className="rounded-lg border border-warning/40 bg-warning-soft p-3 sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-warning-strong" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-warning-strong">
              Stok tinggal <span className="tabular">{formatNumber(forecast.currentStock)}</span>{" "}
              dari ambang <span className="tabular">{formatNumber(lowStockThreshold)}</span>
              {measurable
                ? ` — ${days < 1 ? "perkiraan habis hari ini" : `perkiraan cukup ${formatNumber(days)} hari lagi`}`
                : ""}
            </p>
            <p className="mt-0.5 text-xs text-warning-strong/85">
              {measurable ? (
                <>
                  Rata-rata terjual{" "}
                  <span className="tabular">{formatNumber(forecast.movingAverage30)}</span> {unit}
                  /hari dalam 30 hari terakhir.
                </>
              ) : (
                <>Belum ada penjualan tercatat dalam 30 hari terakhir.</>
              )}
              {suggestion ? (
                <>
                  {" "}
                  Saran produksi: <span className="tabular">{formatNumber(suggestion.qty)}</span> {unit}.
                </>
              ) : null}
            </p>
          </div>
        </div>

        {suggestion ? (
          <Button size="sm" asChild className="shrink-0 sm:ml-4">
            <Link href="/warehouse/production-batches">Buat batch produksi</Link>
          </Button>
        ) : null}
      </div>
    </section>
  );
}
