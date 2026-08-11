import Link from "next/link";
import { AlertTriangle, ChevronRight } from "lucide-react";
import type { OwnerDashboard } from "@anekasnack/types";
import { formatCurrency, formatCurrencyCompact, formatNumber, formatTime } from "@anekasnack/format";

type LowStockItem = OwnerDashboard["lowStockItems"][number];
type RecentOrder = OwnerDashboard["recentOrders"][number];
type TopProduct = OwnerDashboard["topProducts"][number];

/** Produk terlaris — bar proporsional terhadap produk teratas (nilai penjualan). */
export function TopProductsCard({ products }: { products: TopProduct[] }) {
  const max = products[0]?.totalRevenue ?? 0;
  return (
    <section className="flex flex-col rounded-lg border border-border bg-card p-4 sm:p-5">
      <h2 className="font-display text-sm font-semibold">Produk Terlaris</h2>
      <p className="mt-0.5 text-xs text-hint">Berdasarkan nilai penjualan</p>
      {products.length === 0 ? (
        <p className="mt-6 text-xs text-hint">Belum ada penjualan pada periode ini</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3.5">
          {products.map((p) => (
            <li key={p.productId} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[0.8rem] font-medium">{p.productName}</span>
                <span className="tabular shrink-0 text-xs">{formatCurrencyCompact(p.totalRevenue)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${max > 0 ? Math.round((p.totalRevenue / max) * 100) : 0}%` }}
                />
              </div>
              <span className="tabular text-[0.7rem] text-hint">{formatNumber(p.totalQty)} pcs</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Stok menipis — merah hanya untuk yang di bawah setengah ambang (paling kritis). */
export function LowStockCard({ items, count }: { items: LowStockItem[]; count: number }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-3.5">
        <AlertTriangle className="size-4 shrink-0 text-warning" />
        <h2 className="font-display text-sm font-semibold">Stok Menipis</h2>
        {count > 0 ? (
          <span className="ml-auto rounded-full bg-warning-soft px-2 py-0.5 text-[0.65rem] font-semibold text-warning-strong">
            {count} produk
          </span>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-xs text-hint">Semua stok di atas ambang</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((it) => (
            <li
              key={it.productId}
              className="flex items-center justify-between gap-3 border-b border-muted px-4 py-3 last:border-b-0"
            >
              <span className="truncate text-[0.8rem] font-medium">{it.name}</span>
              <span
                className={
                  it.qty * 2 <= it.threshold
                    ? "tabular shrink-0 text-xs text-danger"
                    : "tabular shrink-0 text-xs text-warning-strong"
                }
              >
                {formatNumber(it.qty)} / {formatNumber(it.threshold)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Transaksi terbaru. Di ≥768px tampil sebagai baris tabel; di bawahnya kartu bertumpuk
 * (nomor dokumen + jam turun ke baris kedua) supaya tidak ada scroll horizontal.
 */
export function RecentOrdersCard({ orders }: { orders: RecentOrder[] }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <h2 className="font-display text-sm font-semibold">Transaksi Terbaru</h2>
        <Link
          href="/owner/invoices"
          className="flex items-center gap-1 text-xs font-semibold text-primary-strong hover:underline"
        >
          Semua invoice
          <ChevronRight className="size-3.5" />
        </Link>
      </div>
      {orders.length === 0 ? (
        <p className="px-4 py-8 text-center text-xs text-hint">Belum ada transaksi</p>
      ) : (
        <ul className="flex flex-col">
          {orders.map((o) => (
            <li
              key={o.id}
              className="flex flex-col gap-1 border-b border-muted px-4 py-3 last:border-b-0 md:flex-row md:items-center md:gap-4"
            >
              <span className="tabular shrink-0 text-xs text-muted-foreground md:w-40">{o.docNo}</span>
              <span className="min-w-0 flex-1 truncate text-[0.8rem] font-medium">{o.outletName}</span>
              <span className="flex items-center gap-3 md:gap-4">
                {/* Lebarnya md:w-20, bukan md:w-14: jamnya kini berlabel zona
                    ("22.54 WITA"), dan kolom selebar angka saja akan memotongnya. */}
                <span className="tabular text-[0.7rem] text-hint md:w-20 md:text-right">
                  {formatTime(o.issuedAt, o.createdTz)}
                </span>
                <span className="tabular ml-auto text-[0.8rem] font-medium md:w-28 md:text-right">
                  {formatCurrency(o.totalAmount)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
