import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import type { SalesComparison, TrendDirection } from "@anekasnack/types";
import { formatCurrencyDelta, formatPercent } from "@anekasnack/format";
import { PERIOD_PREVIOUS_LABEL, type DashboardPeriod } from "../periods";

const DIRECTION = {
  UP: { icon: TrendingUp, className: "text-success-strong" },
  DOWN: { icon: TrendingDown, className: "text-danger-strong" },
  FLAT: { icon: Minus, className: "text-muted-foreground" },
} satisfies Record<TrendDirection, { icon: typeof Minus; className: string }>;

/**
 * Chip pembanding pada KPI penjualan (§14.1 `salesComparison`).
 *
 * Komponen ini TIDAK menghitung apa pun: persen, selisih, dan arah semuanya
 * dikomputasi backend. Kalau FE ikut menghitung, angka di dashboard bisa berbeda
 * dari angka di laporan hanya karena beda pembulatan.
 */
export function SalesDeltaChip({
  comparison,
  period,
}: {
  comparison: SalesComparison;
  period: DashboardPeriod;
}) {
  const { icon: Icon, className } = DIRECTION[comparison.direction];

  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.7rem]">
      <Icon className={`size-3.5 shrink-0 ${className}`} aria-hidden />
      <span className={`font-semibold ${className}`}>
        {formatPercent(comparison.deltaPercent, { signed: true })}
      </span>
      <span className="text-hint">{PERIOD_PREVIOUS_LABEL[period]}</span>
      <span className="tabular text-hint">({formatCurrencyDelta(comparison.deltaAmount)})</span>
    </p>
  );
}
