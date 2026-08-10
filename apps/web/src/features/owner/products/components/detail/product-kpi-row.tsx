import type { Product, ProductForecast } from "@anekasnack/types";
import { formatCurrency, formatNumber } from "@anekasnack/format";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/shared/lib/cn";
import { isBelowThreshold } from "../../selectors";

/**
 * Empat angka yang paling sering dicari, sejajar di satu baris.
 *
 * Dua di antaranya bergantung pada endpoint yang belum ada di backend (forecast). Kartunya
 * tetap dirender dengan strip "—" alih-alih dihilangkan: baris tiga kartu yang kadang jadi
 * empat membuat tata letak bergeser antar produk, dan pembaca kehilangan pegangan posisi.
 *
 * Di ponsel jadi 2×2 — empat kolom di 390px menyisakan lebar ~80px per kartu, yang memaksa
 * "Rp 15.000" terpotong justru pada angka yang paling perlu dibaca utuh.
 */
export function ProductKpiRow({
  product,
  sellableQty,
  forecast,
}: {
  product: Product;
  /** `undefined` = saldo stok gagal dimuat atau tak boleh dilihat user ini. */
  sellableQty?: number;
  /** `null` = endpoint forecast belum tersedia. */
  forecast?: ProductForecast | null;
}) {
  const low = sellableQty !== undefined && isBelowThreshold(sellableQty, product.lowStockThreshold);
  /**
   * Backend mengirim angka batas (999) untuk produk yang praktis tidak pernah terjual —
   * itu penanda "tak terhitung", bukan ramalan bahwa stok cukup tiga tahun. Menampilkannya
   * apa adanya membuat owner membaca kepastian yang tidak ada.
   */
  const measurable = Boolean(forecast && forecast.movingAverage30 > 0);
  const days = measurable ? forecast!.estimatedDaysCover : undefined;
  const daysCritical = days !== undefined && days < 1;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi
        label="Harga dasar"
        value={formatCurrency(product.basePrice)}
        note={`per ${product.unit}`}
      />
      <Kpi
        label="Stok layak jual"
        value={sellableQty === undefined ? "—" : `${formatNumber(sellableQty)} ${product.unit}`}
        note={
          low
            ? `di bawah ambang ${formatNumber(product.lowStockThreshold)}`
            : `ambang ${formatNumber(product.lowStockThreshold)}`
        }
        tone={low ? "danger" : "default"}
      />
      <Kpi
        label="Rata-rata jual"
        value={measurable ? `${formatNumber(forecast!.movingAverage30)} ${product.unit}` : "—"}
        note={measurable ? "per hari · 30 hari" : "belum ada penjualan 30 hari"}
      />
      <Kpi
        label="Perkiraan cukup"
        value={days === undefined ? "—" : `${formatNumber(days)} hari`}
        note={measurable ? "pada laju jual saat ini" : "belum bisa diperkirakan"}
        tone={daysCritical ? "danger" : "default"}
      />
    </div>
  );
}

function Kpi({
  label,
  value,
  note,
  tone = "default",
}: {
  label: string;
  value: string;
  note: string;
  tone?: "default" | "danger";
}) {
  return (
    <Card>
      <CardContent className="p-3 sm:p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p
          className={cn(
            "tabular mt-1 text-lg font-semibold sm:text-xl",
            tone === "danger" && "text-danger-strong",
          )}
        >
          {value}
        </p>
        <p
          className={cn(
            "mt-0.5 truncate text-xs",
            tone === "danger" ? "text-danger-strong/80" : "text-muted-foreground",
          )}
        >
          {note}
        </p>
      </CardContent>
    </Card>
  );
}
