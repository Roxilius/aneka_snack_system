import { Undo2 } from "lucide-react";
import type { BalanceStockDocument } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";

/**
 * Dokumen RETUR BARANG (balance stock) sebuah kunjungan — kartu KEDUA dari lima, berdiri
 * tepat di antara serah-terima barang dan tagihan.
 *
 * <b>Kenapa urutannya begitu.</b> Kelima kartu dibaca dari atas ke bawah sebagai riwayat
 * kunjungan: barang keluar → sisanya dihitung dan pulang → yang laku ditagihkan → uang masuk
 * → sisanya diberikan gratis. Tanpa kartu ini (keadaan sampai 25 Agu 2026) halaman memajang
 * barang yang KELUAR dan uang yang MASUK tanpa satu pun tanda tentang barang yang PULANG di
 * antara keduanya — dan kunjungan yang seluruh pekerjaannya justru menghitung sisa titipan
 * terbaca seolah tidak melakukan apa-apa.
 *
 * <b>Baris ber-qty 0/0/0 DITAMPILKAN, tidak disaring.</b> Ia pernyataan "produk ini sudah
 * dihitung, ternyata laku habis" — berbeda dari produk yang tak pernah dihitung, dan justru
 * pembedaan itulah yang dicari saat outlet menyanggah tagihannya.
 *
 * <b>Tanpa satu pun angka rupiah.</b> Retur adalah pergerakan BARANG; nilai yang laku
 * dihitung dan ditagihkan oleh kartu invoice di bawahnya. Mencetak rupiah di sini berarti
 * dua kartu memajang angka yang bisa berselisih untuk satu perhitungan yang sama.
 */
export function ActivityBalanceCard({
  documents,
}: {
  /** `null` = gagal dimuat; array kosong = kunjungan tanpa retur (sah). */
  documents: BalanceStockDocument[] | null;
}) {
  const rows = documents ?? [];

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <Undo2 aria-hidden className="size-4 text-muted-foreground" />
          Retur barang
        </h2>
        <span className="tabular text-sm text-muted-foreground">
          {documents ? `${formatNumber(rows.length)} perhitungan` : "—"}
        </span>
      </header>

      {!documents ? (
        /* Kartu yang GAGAL dimuat tetap dirender dan MENGAKU tidak tahu — kartu yang hilang
           terbaca sebagai kunjungan tanpa retur, dan itu kesimpulan yang berbeda jauh. */
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Dokumen retur gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      ) : rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Kunjungan ini tidak menghitung sisa titipan. Balance stock hanya dikerjakan bila
          outletnya masih memegang barang dari serah-terima sebelumnya.
        </p>
      ) : (
        <ul className="flex flex-col">
          {rows.map((doc) => (
            <BalanceRow key={doc.activityStockReturnIds.join("-")} doc={doc} />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Satu perhitungan.
 *
 * <b>Ketiga kondisi disebut TERPISAH, tidak dijumlahkan.</b> "12 pcs kembali" menyembunyikan
 * bahwa 2 di antaranya rusak — dan yang dicari gudang saat memeriksa muatan van yang pulang
 * justru pemisahan itu. Kondisi yang bernilai nol tidak dicetak: deretan "0 rusak · 0
 * kedaluwarsa" di setiap baris membuat angka yang benar-benar ada tenggelam.
 */
function BalanceRow({ doc }: { doc: BalanceStockDocument }) {
  const total = doc.returnItems.reduce(
    (sum, item) => sum + item.qtyGood + item.qtyObbf + item.qtySpoiled,
    0,
  );

  return (
    <li className="flex flex-col gap-2 border-b border-border px-4 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-sm font-medium">
          {formatNumber(doc.returnItems.length)} produk dihitung
        </span>
        <span className="tabular text-sm text-muted-foreground">
          {formatNumber(total)} pcs kembali ke van
        </span>
      </div>

      {doc.createdAt ? (
        <p className="text-xs text-muted-foreground">
          {formatDateTime(doc.createdAt, doc.createdTz)}
        </p>
      ) : null}

      <ul className="flex flex-col gap-1">
        {doc.returnItems.map((item) => {
          const kembali = item.qtyGood + item.qtyObbf + item.qtySpoiled;
          const rincian = [
            item.qtyGood > 0 ? `${formatNumber(item.qtyGood)} bagus` : null,
            item.qtyObbf > 0 ? `${formatNumber(item.qtyObbf)} OBBF` : null,
            item.qtySpoiled > 0 ? `${formatNumber(item.qtySpoiled)} rusak` : null,
          ]
            .filter(Boolean)
            .join(" · ");

          return (
            <li
              key={item.productId}
              className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm"
            >
              {/* Produk yang sudah dihapus kehilangan NAMANYA, bukan barisnya — aturan yang
                  sama dengan kartu invoice & FOC. */}
              <span className="text-muted-foreground">
                {item.productName ?? "Produk sudah dihapus"}
              </span>
              <span className="tabular">
                {kembali === 0 ? "laku habis" : rincian}
              </span>
            </li>
          );
        })}
      </ul>

      {doc.notes ? <p className="text-xs text-hint">{doc.notes}</p> : null}

      {doc.photoUrls && doc.photoUrls.length > 0 ? (
        <p className="text-xs text-hint">
          {formatNumber(doc.photoUrls.length)} foto bukti
        </p>
      ) : null}
    </li>
  );
}
