"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency, formatCurrencyCompact } from "@anekasnack/format";
import type { TopSalesBar } from "../types";
import { shortName } from "../selectors";

/**
 * Lima sales dengan penjualan tertinggi (FR-PERF-04, AC-4).
 *
 * **Warna diambil dari token lewat `currentColor`** (wrapper `text-primary`): atribut
 * presentasi SVG tidak selalu me-resolve `var(--…)`, sedangkan `currentColor` selalu.
 * Aturan yang sama sudah dipakai `sales-trend-card.tsx`; hex dilarang di seluruh repo.
 *
 * Urutannya datang dari SERVER — komponen ini tidak mengurut ulang. Kalau ia mengurut
 * sendiri, lima batang di sini bisa berbeda dari lima baris teratas tabel tepat di
 * bawahnya, dan tak ada yang terlihat salah.
 */
export function TopSalesChart({ bars }: { bars: TopSalesBar[] }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Lima penjualan tertinggi</h2>
      <p className="mt-0.5 text-[0.7rem] text-hint">
        Sales yang belum menjual apa pun tidak dibuatkan batang — ia tetap ada di tabel di
        bawah.
      </p>

      <div className="mt-4 h-56 w-full text-primary sm:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bars} margin={{ top: 4, right: 8, bottom: 4, left: 8 }}>
            <CartesianGrid
              vertical={false}
              stroke="currentColor"
              className="text-border"
              strokeDasharray="3 3"
            />
            <XAxis
              dataKey="salesName"
              tickFormatter={shortName}
              tickLine={false}
              axisLine={false}
              className="text-hint"
              tick={{ fill: "currentColor", fontSize: 11 }}
            />
            <YAxis
              tickFormatter={(value: number) => formatCurrencyCompact(value)}
              tickLine={false}
              axisLine={false}
              width={64}
              className="text-hint"
              tick={{ fill: "currentColor", fontSize: 11 }}
            />
            <Tooltip content={<TopSalesTooltip />} cursor={false} />
            <Bar
              dataKey="totalSales"
              fill="currentColor"
              radius={[4, 4, 0, 0]}
              maxBarSize={56}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function TopSalesTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: TopSalesBar }[];
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs shadow-sm">
      <p className="font-medium">{row.salesName}</p>
      <p className="tabular text-muted-foreground">{formatCurrency(row.totalSales)}</p>
    </div>
  );
}
