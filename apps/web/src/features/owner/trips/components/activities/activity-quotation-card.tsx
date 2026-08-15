import { PackageCheck } from "lucide-react";
import type { Quotation } from "@anekasnack/types";
import { lineSubtotal } from "@anekasnack/calc";
import { formatCurrency, formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { QUOTATION_CONSIGNMENT_NOTE, QUOTATION_STATUS_LABEL } from "../../selectors";

/**
 * Dokumen SERAH-TERIMA BARANG yang lahir dari satu kunjungan — kartu pertama dari empat
 * (quotation → invoice → kuitansi → FOC), berurutan sesuai urutan kejadiannya. Membaca
 * keempatnya dari atas ke bawah adalah membaca riwayat kunjungan itu: barang keluar,
 * tagihan terbit, uang masuk, sisanya diberikan gratis.
 *
 * **Statusnya DITERJEMAHKAN, bukan disalin.** `PENDING` dalam bahasa sehari-hari berarti
 * menggantung atau gagal, padahal di sini ia bentuk penjualan yang sah — lihat
 * `QUOTATION_STATUS_LABEL` beserta keterangannya.
 *
 * **Baris produknya memang TANPA nama, dan itu bukan data yang hilang.**
 * `QuotationResponse.Item` backend hanya membawa `productId`, `qty`, `unitPrice`, dan
 * `subtotal` — tipe BASE mengikuti DTO (`Omit<LineItem,"productName">`). Merender
 * `productName` di sini akan mencetak "undefined" di setiap baris, jadi kartu ini
 * menyebutkan ketiadaan namanya sekaligus menunjuk ke kartu invoice di bawahnya, yang
 * baris-barisnya justru membawa nama lengkap.
 */
export function ActivityQuotationCard({
  quotations,
  closed,
  canceled,
}: {
  /** `null` = gagal dimuat; array kosong = kunjungan tanpa dokumen (sah). */
  quotations: Quotation[] | null;
  /** Outlet TUTUP saat didatangi — kunjungan sah yang memang tak bertransaksi. */
  closed: boolean;
  /** Kunjungan DIBATALKAN — tak pernah sampai ke transaksi. */
  canceled: boolean;
}) {
  const rows = quotations ?? [];
  const anyConsignment = rows.some((quotation) => quotation.status === "PENDING");

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <PackageCheck aria-hidden className="size-4 text-muted-foreground" />
          Serah-terima barang
        </h2>
        <span className="tabular text-sm text-muted-foreground">
          {quotations ? `${formatNumber(rows.length)} dokumen` : "—"}
        </span>
      </header>

      {!quotations ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Dokumen serah-terima gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      ) : rows.length === 0 ? (
        /* Tiga sebab kosong, tiga kalimat. Daftar kosong yang sama menyembunyikan
           bedanya: outlet TUTUP memang tak bertransaksi, kunjungan DIBATALKAN tak pernah
           sampai ke transaksi, dan kunjungan biasa tanpa dokumen berarti sales datang
           tetapi tak ada yang diambil. */
        <p className="px-4 py-6 text-sm text-muted-foreground">
          {closed
            ? "Outlet tutup saat didatangi, jadi tidak ada barang yang diserahkan."
            : canceled
              ? "Kunjungan dibatalkan sebelum ada serah-terima barang."
              : "Kunjungan ini tidak menyerahkan barang apa pun."}
        </p>
      ) : (
        <>
          {/* Keterangan konsinyasi hanya muncul bila ada barisnya. Keterangan yang selalu
              tampil berhenti dibaca justru pada kartu yang membutuhkannya. */}
          {anyConsignment ? (
            <p className="border-b border-muted bg-muted/40 px-4 py-2.5 text-[0.7rem] text-hint">
              {QUOTATION_CONSIGNMENT_NOTE}
            </p>
          ) : null}

          <ul className="flex flex-col">
            {rows.map((quotation) => (
              <QuotationRow key={quotation.id} quotation={quotation} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function QuotationRow({ quotation }: { quotation: Quotation }) {
  const items = quotation.items ?? [];

  return (
    <li className="border-b border-muted px-4 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="tabular text-[0.85rem] font-medium">{quotation.docNo}</p>
        <p className="tabular text-sm font-medium">{formatCurrency(quotation.subtotal)}</p>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <Badge variant={quotation.status === "SUCCESS" ? "success" : "warning"}>
          {QUOTATION_STATUS_LABEL[quotation.status]}
        </Badge>
        {/* Retur DISEBUT, bukan disimpulkan dari selisih angka: barang yang kembali
            adalah satu-satunya sebab subtotal dokumen ini berbeda dari yang dimuat
            sales pagi harinya. */}
        {quotation.isReturned ? <Badge variant="muted">Ada retur</Badge> : null}
        <span className="tabular text-xs text-muted-foreground">
          {formatNumber(items.length)} baris produk
        </span>
        {/* Waktu terbit dokumen, DIPAJANG memakai `createdTz`-nya sendiri — bukan zona
            server, bukan zona pembaca. Dokumen yang lahir di Aceh terbaca dengan jam
            Aceh oleh owner yang membukanya dari mana pun.

            Bisa saja sama dengan jam check-in di kartu identitas, dan bisa juga tidak:
            satu kunjungan boleh menerbitkan beberapa dokumen pada jam yang berbeda, dan
            justru selisih itu yang menerangkan urutannya. */}
        {quotation.createdAt ? (
          <span className="tabular text-xs text-hint">
            {formatDateTime(quotation.createdAt, quotation.createdTz)}
          </span>
        ) : null}
      </div>

      {items.length > 0 ? (
        <ul className="mt-1.5 flex flex-col gap-0.5">
          {items.map((item, index) => (
            <li
              // `productId` bisa berulang dalam satu dokumen (harga berbeda per baris),
              // jadi indeks ikut menyusun kunci — barisnya urutan, bukan himpunan.
              key={`${item.productId}-${index}`}
              className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground"
            >
              <span className="min-w-0 flex-1 truncate">
                {/* Nama produk DIDAHULUKAN, jumlah & harga menyusul: yang ditanyakan orang
                    saat membuka dokumen serah-terima adalah "barang apa", bukan "berapa
                    kali berapa". Produk yang sudah dihapus tetap merender barisnya —
                    `productName` null, dan yang hilang cuma labelnya, bukan fakta bahwa
                    barangnya pernah diserahkan. */}
                {item.productName ?? "Produk dihapus"}{" "}
                <span className="tabular text-hint">
                  {formatNumber(item.qty)} × {formatCurrency(item.unitPrice)}
                </span>
              </span>
              {/* `subtotal` backend didahulukan; `lineSubtotal` hanya menambal baris
                  lama yang tak membawanya. Perkalian tetap lewat `@anekasnack/calc`,
                  bukan `qty * unitPrice` di layar — matematika uang punya satu rumah. */}
              <span className="tabular shrink-0">
                {formatCurrency(item.subtotal ?? lineSubtotal(item.qty, item.unitPrice))}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
