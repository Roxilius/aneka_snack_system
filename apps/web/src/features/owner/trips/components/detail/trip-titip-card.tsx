import { PackageOpen } from "lucide-react";
import type { StockTitip } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { remainingTitipQty } from "../../selectors";
import { labelProduk } from "@/shared/lib/product-label";

/**
 * Kartu titipan yang MASIH terbuka (§6.4) — baca-saja.
 *
 * **Titip ≠ konsinyasi**: barangnya diparkir, tidak dijual. Dan sisanya BERTAHAN
 * melewati penutupan trip (UC-O-17 Alt-A), jadi kartu ini tetap berisi meski tripnya
 * sudah Selesai — itu bukan kelalaian, melainkan barang perusahaan yang masih berada di
 * tempat orang lain. Menghilangkannya saat trip ditutup berarti kehilangan jejaknya.
 *
 * Menitipkan & mengambil kembali dilakukan SALES dari lapangan (`titip:create` /
 * `titip:pickup`), jadi tidak ada aksi apa pun di sini.
 */
export function TripTitipCard({
  titips,
  tripClosed,
}: {
  /** `null` = gagal dimuat; kartunya tetap dirender dengan "—". */
  titips: StockTitip[] | null;
  tripClosed: boolean;
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <PackageOpen aria-hidden className="size-4 text-muted-foreground" />
          Titipan terbuka
        </h2>
        <span className="tabular text-sm text-muted-foreground">
          {titips ? `${titips.length} dokumen` : "—"}
        </span>
      </header>

      {!titips ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Daftar titipan gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      ) : titips.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Tidak ada barang yang sedang dititipkan pada trip ini.
        </p>
      ) : (
        <div className="p-4">
          {tripClosed ? (
            <p className="mb-3 rounded-md bg-warning-soft px-3 py-2 text-xs text-warning-strong">
              Trip sudah ditutup, tetapi titipan di bawah <strong>belum diambil</strong>.
              Barangnya masih berada di tempat perantara dan tetap milik perusahaan.
            </p>
          ) : null}

          <ul className="flex flex-col divide-y divide-border">
            {titips.map((titip) => (
              <li key={titip.id} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {titip.titipPlaceName ?? titip.titipPlace?.name ?? "Tempat tidak diketahui"}
                    </p>
                    <p className="tabular mt-0.5 text-xs text-muted-foreground">
                      {formatDateTime(titip.titipedAt, titip.createdTz)}
                    </p>
                  </div>
                  <span className="tabular shrink-0 text-sm">
                    {formatNumber(remainingTitipQty(titip))} pcs
                  </span>
                </div>

                <ul className="mt-1.5 flex flex-col gap-0.5">
                  {titip.items.map((item, index) => {
                    const sisa = item.qty - (item.pickedQty ?? 0);
                    return (
                      <li
                        key={item.id ?? `${item.productId}-${index}`}
                        className="flex items-center justify-between gap-3 text-xs text-muted-foreground"
                      >
                        <span className="truncate">{labelProduk(item.productName)}</span>
                        {/* "40 dari 100 sudah diambil" hanya bisa ditulis karena backend
                            membawa qty AWAL berdampingan dengan pickedQty. */}
                        <span className="tabular shrink-0">
                          sisa {formatNumber(sisa)} dari {formatNumber(item.qty)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
