import { Receipt } from "lucide-react";
import type { ExpenseListPage } from "@anekasnack/types";
import { formatCurrency, formatDateTime } from "@anekasnack/format";
import { EXPENSE_CATEGORY_LABEL, expenseBreakdown, sortExpensesByNewest } from "../../selectors";

/**
 * Kartu biaya trip (§12.2) — BACA-SAJA.
 *
 * Pencatatan biaya milik SALES di lapangan (`expense:create` ada pada `SALES_STAFF`),
 * dan tempatnya di aplikasi mobile. Form di sini akan jadi jalur kedua yang jarang
 * dipakai tapi harus tetap dirawat.
 *
 * Rekap per kategori datang dari `summary.byCategory` BACKEND — dihitung `group by` atas
 * SELURUH hasil filter, bukan atas halaman yang tampil. Menjumlahkannya dari `content`
 * di sini akan salah begitu biayanya lebih dari satu halaman (conventions.md §1).
 *
 * `failed` dirender sebagai kartu ber-"—", bukan dihilangkan: kartu yang hilang terbaca
 * sebagai "trip ini tidak punya biaya", sedangkan yang gagal muat memang tidak diketahui
 * (aturan `owner/outlets/[id]`).
 */
export function TripExpenseCard({
  data,
  createdTz,
}: {
  /** `null` = gagal dimuat. */
  data: ExpenseListPage | null;
  /** Zona dokumen trip — hanya cadangan; tiap biaya membawa zonanya sendiri. */
  createdTz: string;
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <Receipt aria-hidden className="size-4 text-muted-foreground" />
          Biaya trip
        </h2>
        <span className="tabular text-sm font-semibold">
          {data ? formatCurrency(data.summary.totalAmount) : "—"}
        </span>
      </header>

      {!data ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Rincian biaya gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      ) : data.content.content.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Belum ada biaya yang dicatat pada trip ini. Sales mencatatnya dari aplikasi
          lapangan.
        </p>
      ) : (
        <div className="flex flex-col gap-4 p-4">
          <ul className="flex flex-col gap-2">
            {expenseBreakdown(data.summary).map((row) => (
              <li key={row.category} className="flex items-center gap-3">
                <span className="w-28 shrink-0 text-sm text-muted-foreground">{row.label}</span>
                {/* Bar proporsi, bukan grafik: perbandingannya cuma antar kategori dalam
                    satu trip, dan sumbu apa pun di sini hanya menambah tinta. */}
                <span
                  aria-hidden
                  className="h-1.5 min-w-0.5 rounded-full bg-primary"
                  style={{ width: `${Math.max(row.percentage, 2)}%` }}
                />
                <span className="tabular ml-auto shrink-0 text-sm">
                  {formatCurrency(row.amount)}
                </span>
              </li>
            ))}
          </ul>

          <ul className="flex flex-col divide-y divide-border border-t border-border">
            {sortExpensesByNewest(data.content.content).map((expense) => (
              <li key={expense.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm">
                    {EXPENSE_CATEGORY_LABEL[expense.category]}
                    {expense.notes ? (
                      <span className="text-muted-foreground"> · {expense.notes}</span>
                    ) : null}
                  </p>
                  <p className="tabular mt-0.5 text-xs text-muted-foreground">
                    {/* Zona dokumen BIAYA, bukan zona trip: biaya perjalanan justru
                        paling sering dicatat jauh dari zona tempat trip dibuat. */}
                    {formatDateTime(expense.spentAt, expense.createdTz ?? createdTz)}
                    {expense.docNo ? ` · ${expense.docNo}` : ""}
                  </p>
                </div>
                <span className="tabular shrink-0 text-sm">{formatCurrency(expense.amount)}</span>
              </li>
            ))}
          </ul>

          {data.content.metadata.totalElements > data.content.content.length ? (
            <p className="text-xs text-muted-foreground">
              Menampilkan {data.content.content.length} dari{" "}
              {data.content.metadata.totalElements} catatan biaya.
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
