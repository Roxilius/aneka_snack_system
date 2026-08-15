import { ReceiptText } from "lucide-react";
import type { Invoice } from "@anekasnack/types";
import { lineSubtotal } from "@anekasnack/calc";
import { formatCurrency, formatDate, formatNumber } from "@anekasnack/format";
import { InvoiceStatusBadge } from "./invoice-status-badge";

/**
 * TAGIHAN yang terbit dari satu kunjungan — kartu kedua dari empat.
 *
 * Sumbernya `GET /invoices?activityId=`, BUKAN ringkasan `quotation.invoice` yang dulu
 * menempel sebagai chip kecil di baris serah-terima. Ringkasan itu hanya empat field
 * tanpa satu pun baris produk, tanpa `paidAmount`, `outstandingAmount`, maupun
 * `dueDate` — dan memajang keduanya sekaligus berarti angka yang sama tampil dua kali
 * dalam dua bentuk, lalu yang ringkas diam-diam berbeda begitu invoice-nya berubah.
 *
 * Kartunya SELALU dirender, termasuk pada kunjungan konsinyasi yang memang belum punya
 * invoice sama sekali. Kartu yang hilang tak bisa dibedakan dari kartu yang gagal
 * dimuat, dan justru pada kunjungan konsinyasi-lah owner paling ingin memastikan
 * tagihannya memang belum terbit — bukan menebak apakah bagiannya yang tidak sampai.
 */
export function ActivityInvoiceCard({
  invoices,
}: {
  /** `null` = gagal dimuat; array kosong = belum ada tagihan (sah). */
  invoices: Invoice[] | null;
}) {
  const rows = invoices ?? [];

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <ReceiptText aria-hidden className="size-4 text-muted-foreground" />
          Tagihan (invoice)
        </h2>
        <span className="tabular text-sm text-muted-foreground">
          {invoices ? `${formatNumber(rows.length)} invoice` : "—"}
        </span>
      </header>

      {!invoices ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Data tagihan gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      ) : rows.length === 0 ? (
        /* Sebabnya DISEBUT, bukan dibiarkan sebagai daftar kosong. Kalimatnya menunjuk
           ke kartu di atas alih-alih mengklaim statusnya sendiri: quotation dimuat di
           Suspense yang berbeda, jadi kartu ini memang tidak tahu apakah dokumennya
           berstatus konsinyasi — dan menuliskannya sebagai fakta akan menjadi tebakan
           yang terbaca seperti data. */
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Belum ada tagihan yang terbit dari kunjungan ini. Pada penjualan konsinyasi itu
          normal: periksa status dokumen di kartu serah-terima di atas — yang berlabel
          “Konsinyasi” baru ditagih saat sisa barangnya dihitung ulang pada kunjungan
          berikutnya.
        </p>
      ) : (
        <ul className="flex flex-col">
          {rows.map((invoice) => (
            <InvoiceRow key={invoice.id} invoice={invoice} />
          ))}
        </ul>
      )}
    </section>
  );
}

function InvoiceRow({ invoice }: { invoice: Invoice }) {
  const items = invoice.items ?? [];

  return (
    <li className="border-b border-muted px-4 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="tabular text-[0.85rem] font-medium">{invoice.docNo}</p>
        <p className="tabular text-sm font-medium">{formatCurrency(invoice.totalAmount)}</p>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <InvoiceStatusBadge status={invoice.status} />
        {invoice.issuedAt ? (
          <span className="tabular text-xs text-muted-foreground">
            Terbit {formatDate(invoice.issuedAt, invoice.createdTz)}
          </span>
        ) : null}
        {/* `dueDate` null BUKAN data yang kurang — ia berarti tunai/walk-in, dibayar di
            tempat, jadi memang tak punya tempo. Strip kosong di kolom jatuh tempo
            terbaca sebagai tanggal yang lupa diisi, dan owner akan mencari-cari kapan
            tagihan ini menunggak padahal ia sudah selesai sejak awal. */}
        <span className="tabular text-xs text-muted-foreground">
          {invoice.dueDate
            ? `Jatuh tempo ${formatDate(invoice.dueDate)}`
            : "Tunai — tanpa tempo"}
        </span>
      </div>

      {/* Dibayar & sisa dirender hanya bila backend mengirimnya. Keduanya opsional di
          DTO, dan "Rp 0" untuk angka yang tak pernah datang adalah klaim bahwa belum
          ada uang masuk — persis kebalikan dari yang mungkin benar. */}
      {invoice.paidAmount != null || invoice.outstandingAmount != null ? (
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
          {invoice.paidAmount != null ? (
            <span className="tabular text-xs text-muted-foreground">
              Dibayar {formatCurrency(invoice.paidAmount)}
            </span>
          ) : null}
          {invoice.outstandingAmount != null ? (
            <span className="tabular text-xs text-muted-foreground">
              Sisa tagihan {formatCurrency(invoice.outstandingAmount)}
            </span>
          ) : null}
        </div>
      ) : null}

      {items.length > 0 ? (
        <ul className="mt-1.5 flex flex-col gap-0.5">
          {items.map((item, index) => (
            <li
              // `productId` bisa berulang dalam satu invoice (harga berbeda per baris),
              // jadi indeks ikut menyusun kunci.
              key={`${item.productId}-${index}`}
              className="tabular flex items-baseline justify-between gap-3 text-xs text-muted-foreground"
            >
              <span className="min-w-0 truncate">
                {formatNumber(item.qty)} × {item.productName ?? "Produk sudah dihapus"}
                <span className="text-hint"> @ {formatCurrency(item.unitPrice)}</span>
              </span>
              {/* `subtotal` backend didahulukan; `lineSubtotal` menambal baris lama yang
                  tak membawanya — perkalian uang tetap lewat `@anekasnack/calc`. */}
              <span className="shrink-0">
                {formatCurrency(item.subtotal ?? lineSubtotal(item.qty, item.unitPrice))}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
