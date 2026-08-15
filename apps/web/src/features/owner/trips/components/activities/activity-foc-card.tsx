import { Camera, Gift, User } from "lucide-react";
import type { FocListPage, FocTransaction } from "@anekasnack/types";
import { formatCurrency, formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { FOC_NOT_REVENUE_NOTE, FOC_REASON_LABEL } from "@/shared/lib/foc-labels";

/**
 * Barang gratis yang diberikan pada satu kunjungan — UC-O-18(a).
 *
 * Kartunya SELALU dirender, termasuk saat kunjungan tak memberi apa pun. Kartu yang
 * hilang tak bisa dibedakan dari kartu yang gagal dimuat: owner yang tahu sales membawa
 * sampel ke outlet ini lalu tidak menemukan bagiannya sama sekali tidak punya cara
 * mengetahui apakah FOC-nya memang tidak ada, atau bagiannya yang tidak sampai. Keadaan
 * kosong yang berbicara menutup pertanyaan itu; ketiadaan kartu justru membukanya.
 *
 * Angka di kepala kartu diambil dari `summary` backend, bukan dari panjang `content`:
 * daftarnya dipaginasi, dan menghitung sendiri berarti kunjungan dengan FOC lebih banyak
 * daripada satu halaman melaporkan cacah yang salah tanpa ada yang terlihat rusak.
 */
export function ActivityFocCard({
  page,
}: {
  /** `null` = gagal dimuat; `totalTransactions` 0 = kunjungan tanpa FOC (sah). */
  page: FocListPage | null;
}) {
  const rows = page?.content.content ?? [];

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <Gift aria-hidden className="size-4 text-muted-foreground" />
          Barang gratis (FOC)
        </h2>
        <span className="tabular text-sm text-muted-foreground">
          {page ? `${formatNumber(page.summary.totalTransactions)} pemberian` : "—"}
        </span>
      </header>

      {!page ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Data barang gratis gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      ) : rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Tidak ada barang gratis diberikan pada kunjungan ini.
        </p>
      ) : (
        <>
          {/* Nilai total dan keterangannya berdampingan, bukan terpisah: angka rupiah
              berbentuk persis sama dengan angka penjualan di kartu dokumen tepat di
              atasnya, jadi ia harus MENYEBUT sendiri bahwa artinya berbeda. */}
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-muted bg-muted/40 px-4 py-2.5">
            <span className="text-xs text-muted-foreground">Nilai barang diberikan</span>
            <span className="tabular text-sm font-medium">
              {formatCurrency(page.summary.totalValue)}
            </span>
            <p className="w-full text-[0.7rem] text-hint">{FOC_NOT_REVENUE_NOTE}</p>
          </div>

          <ul className="flex flex-col">
            {rows.map((foc) => (
              <FocRow key={foc.id} foc={foc} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function FocRow({ foc }: { foc: FocTransaction }) {
  const photoCount = foc.photos?.length ?? 0;

  return (
    <li className="border-b border-muted px-4 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="tabular text-[0.85rem] font-medium">{foc.docNo}</p>
        <p className="tabular text-sm font-medium">{formatCurrency(foc.totalValue)}</p>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <Badge variant="outline" className="shrink-0 text-[0.65rem] font-normal">
          {FOC_REASON_LABEL[foc.reason]}
        </Badge>
        <span className="tabular text-xs text-muted-foreground">
          {formatDateTime(foc.givenAt, foc.createdTz)}
        </span>
        {/* Penerima hanya berarti pada FOC walk-in: pemberian ke outlet sudah punya
            nama outletnya di kepala halaman, dan mengulangnya di tiap baris tidak
            menambah apa pun. */}
        {foc.recipientName?.trim() ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <User aria-hidden className="size-3 shrink-0" />
            {foc.recipientName}
          </span>
        ) : null}
        {photoCount > 0 ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Camera aria-hidden className="size-3 shrink-0" />
            {/* Foto DICACAH, tidak dirender: backend belum punya penyimpanan berkas
                sama sekali (T-13), sehingga `photoUrl` menunjuk host yang tak pernah
                ada. Memasangnya sebagai <img> menghasilkan gambar rusak di setiap
                baris — lebih buruk daripada menyebut jumlahnya dengan jujur. */}
            {formatNumber(photoCount)} foto
          </span>
        ) : null}
      </div>

      <ul className="mt-1.5 flex flex-col gap-0.5">
        {foc.items.map((item, index) => (
          <li
            // `productId` bisa berulang dalam satu FOC (dua kondisi barang), jadi indeks
            // ikut menyusun kunci — barisnya memang urutan, bukan himpunan.
            key={`${item.productId}-${index}`}
            className="tabular text-xs text-muted-foreground"
          >
            {formatNumber(item.qty)} × {item.productName ?? "Produk sudah dihapus"}
          </li>
        ))}
      </ul>

      {foc.notes?.trim() ? (
        <p className="mt-1.5 rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
          {foc.notes}
        </p>
      ) : null}
    </li>
  );
}
