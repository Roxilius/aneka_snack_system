import type { MonitorDocument } from "@anekasnack/types";
import { formatCurrency, formatDateTime, formatNumber } from "@anekasnack/format";
import {
  MONITOR_DOCUMENT_AMOUNT_LABEL,
  MONITOR_DOCUMENT_LABEL,
  sortMonitorDocumentsByNewest,
} from "../../selectors";

/**
 * Dokumen yang terbit sepanjang trip — terbaru dulu.
 *
 * **Kolom nilainya WAJIB menyebut jenisnya.** `amount` berarti hal yang BERBEDA pada tiap
 * jenis dokumen: subtotal barang yang diserahkan pada slip, total yang ditagihkan pada
 * tagihan, uang yang benar-benar diterima pada kuitansi, dan nilai barang yang diberikan
 * cuma-cuma pada FOC. Satu kolom "Nilai" tanpa keterangan membuat pembacanya
 * menjumlahkan keempatnya di kepala menjadi satu angka yang tak pernah dihitung siapa
 * pun — dan angka itu selalu jauh lebih besar daripada uang yang sungguh bergerak.
 *
 * Karena itu tak ada baris total di sini. Yang sejenis SUDAH dijumlahkan backend di
 * `summary`, dan deretan kartu uang di atas halaman inilah tempatnya.
 *
 * `SWAP` bernilai 0 dan itu BENAR — tukar barang sengaja tak menggerakkan uang sama
 * sekali. Ia dipajang sebagai kalimat, bukan "Rp 0", sebab nol telanjang di kolom uang
 * terbaca sebagai angka yang gagal dihitung.
 */
export function MonitorDocumentFeed({ documents }: { documents: MonitorDocument[] }) {
  const rows = sortMonitorDocumentsByNewest(documents);

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="font-medium">Dokumen terbit</h2>
        <span className="tabular text-sm text-muted-foreground">
          {formatNumber(documents.length)} dokumen
        </span>
      </header>

      {rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Belum ada dokumen yang terbit pada trip ini. Slip serah-terima, tagihan, dan
          kuitansi muncul di sini begitu sales menutup kunjungannya.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-muted">
          {rows.map((doc) => (
            <li
              key={`${doc.type}-${doc.id}`}
              className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-[0.85rem] font-medium">
                  {MONITOR_DOCUMENT_LABEL[doc.type]}{" "}
                  <span className="tabular font-normal text-muted-foreground">{doc.docNo}</span>
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {/* `outletName` kosong adalah keadaan normal pada penjualan walk-in —
                      dilabeli, bukan dibiarkan sebagai baris tanpa tujuan. */}
                  {doc.outletName ?? "Penjualan walk-in"}
                </p>
                <p className="tabular mt-0.5 text-[0.7rem] text-hint">
                  {formatDateTime(doc.issuedAt, doc.createdTz)}
                </p>
              </div>

              <div className="text-right">
                {doc.type === "SWAP" ? (
                  <p className="text-sm text-muted-foreground">Tanpa nilai uang</p>
                ) : (
                  <p className="tabular text-sm font-semibold">{formatCurrency(doc.amount)}</p>
                )}
                {/* Keterangan arti angkanya menempel pada ANGKANYA, bukan di kepala
                    kolom: baris-baris di daftar ini berselang-seling jenisnya, jadi satu
                    kepala kolom tak bisa menerangkan baris mana pun secara khusus. */}
                <p className="mt-0.5 text-[0.7rem] text-hint">
                  {MONITOR_DOCUMENT_AMOUNT_LABEL[doc.type]}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
