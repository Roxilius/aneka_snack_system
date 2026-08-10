"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SalesTrendPoint } from "@anekasnack/types";
import { formatCurrency, formatCurrencyCompact, formatDate } from "@anekasnack/format";

/**
 * Tren penjualan — area chart kurva halus (recharts, sudah ada di dependensi web).
 *
 * Warna diambil dari token lewat `currentColor` (wrapper `text-primary`): atribut
 * presentasi SVG tidak selalu me-resolve `var(--…)`, sedangkan `currentColor` selalu.
 * Jadi tema gelap ikut berubah tanpa hex di komponen.
 *
 * Catatan kontrak: `salesTrend` (§14.1) SELALU 30 hari terakhir dan tidak mengikuti
 * `?period=` — subjudul menyebutkannya supaya tidak menyesatkan.
 */
export function SalesTrendCard({ trend }: { trend: SalesTrendPoint[] }) {
  const data = trend.map((p) => ({ ...p, label: shortDate(p.date) }));
  const ticks = tickLabels(data.map((d) => d.label));

  return (
    <section className="flex flex-col rounded-lg border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-semibold">Tren Penjualan</h2>
          <p className="mt-0.5 text-xs text-hint">
            30 hari terakhir{data.length > 1 ? ` · ${data[0].label} – ${data[data.length - 1].label}` : ""}
          </p>
        </div>
        <span className="flex items-center gap-1.5 text-[0.7rem] text-muted-foreground">
          <span className="size-2 rounded-xs bg-primary" />
          penjualan harian
        </span>
      </div>

      <div className="mt-4 h-44 w-full text-primary">
        {data.length === 0 ? (
          <p className="grid h-full place-items-center text-xs text-hint">Belum ada data penjualan</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="tren-penjualan" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="currentColor" stopOpacity={0.24} />
                  <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="currentColor"
                strokeOpacity={0.35}
                className="text-border"
              />
              <XAxis
                dataKey="label"
                ticks={ticks}
                tickLine={false}
                axisLine={false}
                className="text-hint"
                tick={{ fill: "currentColor", fontSize: 10.5 }}
              />
              <YAxis
                width={54}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => formatCurrencyCompact(v)}
                className="text-hint"
                tick={{ fill: "currentColor", fontSize: 10 }}
              />
              <Tooltip cursor={{ stroke: "currentColor", strokeDasharray: "3 3" }} content={<TrendTooltip />} />
              <Area
                type="monotone"
                dataKey="amount"
                stroke="currentColor"
                strokeWidth={2}
                fill="url(#tren-penjualan)"
                activeDot={{ r: 4, strokeWidth: 2, className: "text-card", stroke: "currentColor" }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

interface TooltipPayload {
  payload?: { date: string; amount: number };
}

function TrendTooltip({ active, payload }: { active?: boolean; payload?: TooltipPayload[] }) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;
  return (
    <div className="rounded-md bg-foreground px-2.5 py-1.5 shadow-md">
      <p className="text-[0.65rem] text-background/70">{formatDate(point.date)}</p>
      <p className="tabular text-xs font-medium text-background">{formatCurrency(point.amount)}</p>
    </div>
  );
}

/** "2026-07-25" → "25 Jul" (tanpa Intl per titik: sumbu X harus ringkas). */
function shortDate(iso: string): string {
  const [, month, day] = iso.split("-");
  const names = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${Number(day)} ${names[Number(month) - 1] ?? ""}`.trim();
}

/** Cukup 3 label sumbu X (awal · tengah · akhir) supaya tidak berdesakan. */
function tickLabels(labels: string[]): string[] {
  if (labels.length <= 3) return labels;
  return [labels[0], labels[Math.floor((labels.length - 1) / 2)], labels[labels.length - 1]];
}
