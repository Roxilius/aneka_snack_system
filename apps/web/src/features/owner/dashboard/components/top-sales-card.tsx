"use client";

import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { OwnerDashboard } from "@anekasnack/types";
import { formatCurrency, formatCurrencyCompact } from "@anekasnack/format";
import { PERIOD_LABEL, type DashboardPeriod } from "../periods";

type TopSalesRow = OwnerDashboard["topSales"][number];

/**
 * Lima sales dengan penjualan tertinggi (FR-PERF-04).
 *
 * **Warna diambil dari token lewat `currentColor`** (wrapper `text-primary`): atribut
 * presentasi SVG tidak selalu me-resolve `var(--…)`, sedangkan `currentColor` selalu.
 * Aturan yang sama dengan `sales-trend-card.tsx`.
 *
 * Urutan dan pemotongan lima baris datang dari SERVER (§14.1), termasuk pembuangan sales
 * yang belum menjual apa pun — batang tak terlihat pada kartu "teratas" hanya memajang
 * orang yang tidak punya penjualan sebagai peserta peringkat.
 *
 * Kartu ini tetap dirender saat daftarnya kosong dan MENGATAKAN sebabnya. Kartu yang
 * menghilang saat kosong tidak bisa dibedakan dari kartu yang gagal dimuat — dan dengan
 * pencatatan penjualan yang belum ada (TECH_DEBT T-2), kosong adalah keadaan yang wajar
 * hari ini, bukan kasus pinggiran.
 */
export function TopSalesCard({
  rows,
  period,
}: {
  rows: TopSalesRow[];
  period: DashboardPeriod;
}) {
  return (
    <section className="flex flex-col rounded-lg border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-semibold">Sales Teratas</h2>
          <p className="mt-0.5 text-xs text-hint">
            Nilai penjualan · {PERIOD_LABEL[period].toLowerCase()}
          </p>
        </div>
        <Link
          href="/owner/performance"
          className="text-xs font-semibold text-primary-strong hover:underline"
        >
          Lihat performance →
        </Link>
      </div>

      {rows.length === 0 ? (
        <p className="mt-6 text-xs text-hint">
          Belum ada penjualan yang tercatat pada periode ini
        </p>
      ) : (
        <div className="mt-4 h-48 w-full text-primary sm:h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 4, right: 8, bottom: 4, left: 8 }}>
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
                width={60}
                className="text-hint"
                tick={{ fill: "currentColor", fontSize: 11 }}
              />
              <Tooltip content={<TopSalesTooltip />} cursor={false} />
              <Bar
                dataKey="totalSales"
                fill="currentColor"
                radius={[4, 4, 0, 0]}
                maxBarSize={48}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

/** Nama Minang kerap tiga kata dan memotong batangnya — sumbu memakai dua kata pertama. */
function shortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts.length <= 2 ? fullName : parts.slice(0, 2).join(" ");
}

function TopSalesTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: TopSalesRow }[];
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
