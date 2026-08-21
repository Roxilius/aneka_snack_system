import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import { formatCurrency, formatCurrencyDelta, formatNumber } from "@anekasnack/format";
import type { SalesPerformance } from "@anekasnack/types";
import { cn } from "@/shared/lib/cn";
import {
  buildSortHref,
  performanceDetailHref,
  type PerformanceQuery,
  type PerformanceSortKey,
} from "../params";
import { PERFORMANCE_COLUMNS, durationLabel } from "../selectors";

/**
 * Tabel peringkat.
 *
 * **Tanpa paginasi dan tanpa `"use client"`.** Barisnya sebanyak staf sales, bukan
 * sebanyak transaksi — dan peringkat yang terpotong halaman bukan peringkat: arti
 * "peringkat 1" akan bergantung pada halaman mana yang sedang dibuka.
 *
 * **Kepala kolom adalah `Link`, bukan tombol pengurut di browser.** Urutan ikut ke URL
 * sehingga bisa dibagikan dan kembali lewat tombol Back — dan, yang lebih menentukan,
 * urutannya lalu berasal dari sumber yang SAMA dengan grafik lima teratas di atasnya.
 * Mengurut di klien membuat keduanya bisa berselisih tanpa ada yang terlihat salah.
 *
 * Nomor urut dipajang apa adanya mengikuti urutan yang berlaku — ia nomor BARIS, bukan
 * peringkat mutlak, dan berubah arti saat kolom lain dipilih. Karena itu ia hanya muncul
 * saat tabel diurut menurun: pada urutan menaik, "1" akan menandai yang paling rendah.
 */
export function PerformanceTable({
  rows,
  query,
}: {
  rows: readonly SalesPerformance[];
  query: PerformanceQuery;
}) {
  const ranked = query.order === "desc";

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full min-w-[56rem] text-sm">
        <thead>
          <tr className="border-b border-border text-left">
            {ranked ? (
              <th scope="col" className="w-10 px-3 py-2.5 text-[0.7rem] text-hint">
                #
              </th>
            ) : null}
            {PERFORMANCE_COLUMNS.map((column) => (
              <SortableHeader key={column.key} column={column} query={query} />
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={row.salesUserId}
              className="border-b border-border last:border-0 hover:bg-muted/50"
            >
              {ranked ? (
                <td className="px-3 py-2.5 text-[0.75rem] text-hint tabular">{index + 1}</td>
              ) : null}
              <td className="px-3 py-2.5">
                <Link
                  href={performanceDetailHref(row.salesUserId, query)}
                  className="font-medium text-primary-strong hover:underline"
                >
                  {row.salesName}
                </Link>
              </td>
              <Num>{formatNumber(row.tripCount)}</Num>
              <Num>{formatCurrency(row.totalSales)}</Num>
              <Num>{formatNumber(row.invoiceCount)}</Num>
              <Num>{formatNumber(row.outletVisited)}</Num>
              <Num>{formatCurrency(row.focValue)}</Num>
              <Num>{formatCurrency(row.expenseTotal)}</Num>
              {/* Margin BOLEH negatif — `formatCurrencyDelta` yang membawa tandanya. */}
              <Num className={row.marginTrip < 0 ? "text-destructive" : undefined}>
                {formatCurrencyDelta(row.marginTrip)}
              </Num>
              <Num className={row.avgActivityDurationMinutes === null ? "text-hint" : undefined}>
                {durationLabel(row.avgActivityDurationMinutes)}
              </Num>
              <Num>{formatCurrency(row.outstandingReceivable)}</Num>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SortableHeader({
  column,
  query,
}: {
  column: (typeof PERFORMANCE_COLUMNS)[number];
  query: PerformanceQuery;
}) {
  const active = query.sortBy === column.key;
  const Arrow = query.order === "asc" ? ArrowUp : ArrowDown;

  return (
    <th
      scope="col"
      aria-sort={active ? (query.order === "asc" ? "ascending" : "descending") : "none"}
      className={cn("px-3 py-2.5 align-bottom", column.numeric && "text-right")}
    >
      <Link
        href={buildSortHref(query, column.key as PerformanceSortKey)}
        scroll={false}
        className={cn(
          "inline-flex items-center gap-1 text-[0.7rem] font-medium whitespace-nowrap transition-colors",
          column.numeric && "flex-row-reverse",
          active ? "text-primary-strong" : "text-muted-foreground hover:text-primary-strong",
        )}
      >
        {column.label}
        {active ? <Arrow className="size-3" aria-hidden /> : null}
      </Link>
      {column.note ? (
        <span
          className={cn("mt-0.5 block text-[0.65rem] font-normal text-hint", column.numeric && "text-right")}
        >
          {column.note}
        </span>
      ) : null}
    </th>
  );
}

function Num({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={cn("px-3 py-2.5 text-right tabular", className)}>{children}</td>;
}
