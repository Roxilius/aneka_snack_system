import { Boxes, PackageOpen } from "lucide-react";
import type { StockBalance, TripStatus, VanLoading } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { PACKAGE_TYPE_LABEL, vanStockRows, vanTotalQty } from "../../selectors";

/**
 * Isi van trip ini + riwayat muatnya.
 *
 * Ada terutama untuk menjawab satu pertanyaan yang sebelumnya tak terjawab di layar mana
 * pun: **kenapa trip ini tidak bisa ditutup.** `POST /trips/{id}/close` menolak selama van
 * belum benar-benar nol (seluruh kondisi), dan sebelum kartu ini owner hanya menerima
 * kalimat penolakan tanpa satu pun cara memeriksa kebenarannya.
 *
 * Karena itu ia dipasang berdampingan dengan bar aksi Tutup trip, dan angkanya sengaja
 * TIDAK menyaring kondisi — himpunannya harus sama persis dengan yang dihitung guard.
 *
 * Mengikuti pola kartu tetangganya (`owner/outlets/[id]`): kartu yang GAGAL dimuat tetap
 * dirender dengan "—", sebab kartu yang hilang terbaca sebagai "van ini kosong" — dan itu
 * kesimpulan yang berlawanan dengan kenyataan yang menahan penutupan.
 */
export function TripVanCard({
  stock,
  loadings,
  tripStatus,
}: {
  /** `null` = gagal dimuat. Berbeda dari `[]`, yang berarti van memang sudah kosong. */
  stock: StockBalance[] | null;
  loadings: VanLoading[] | null;
  tripStatus: TripStatus;
}) {
  const rows = stock ? vanStockRows(stock) : null;
  const total = rows ? vanTotalQty(rows) : null;

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <Boxes aria-hidden className="size-4 text-muted-foreground" />
          Isi van
        </h2>
        <p className="text-sm text-muted-foreground">
          <span className="tabular font-medium text-foreground">
            {total === null ? "—" : formatNumber(total)}
          </span>{" "}
          pcs
        </p>
      </header>

      <div className="px-4 py-3">
        {rows === null ? (
          <p className="text-sm text-muted-foreground">
            Saldo van gagal dimuat, jadi angka di atas tidak bisa dipercaya. Ini BUKAN
            berarti vannya kosong.
          </p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {tripStatus === "CLOSED"
              ? "Van sudah kosong saat trip ditutup."
              : "Van kosong — syarat penutupan trip sudah terpenuhi."}
          </p>
        ) : (
          <>
            <ul className="flex flex-col gap-1.5">
              {rows.map((row) => (
                <li
                  key={`${row.productId}|${row.condition}`}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="min-w-0 truncate">
                    {row.productName}
                    {/* Kondisi disebut HANYA bila bukan GOOD: menuliskannya di setiap
                        baris membuat yang rusak — satu-satunya yang menuntut write-off —
                        tenggelam di antara baris berlabel sama. */}
                    {row.condition !== "GOOD" ? (
                      <span className="ml-2 rounded bg-warning-soft px-1.5 py-0.5 text-xs text-warning-strong">
                        {row.condition}
                      </span>
                    ) : null}
                  </span>
                  <span className="tabular shrink-0 text-muted-foreground">
                    {formatNumber(row.qty)} pcs
                  </span>
                </li>
              ))}
            </ul>

            {tripStatus === "IN_PROGRESS" ? (
              <p className="mt-3 rounded-md bg-warning-soft px-3 py-2 text-xs text-warning-strong">
                Trip belum bisa ditutup selama van masih berisi. Gudang harus melakukan
                opname van, mengembalikan barang yang layak, lalu me-write-off yang rusak
                hingga van benar-benar nol.
              </p>
            ) : null}
          </>
        )}
      </div>

      <VanLoadingHistory loadings={loadings} />
    </section>
  );
}

function VanLoadingHistory({ loadings }: { loadings: VanLoading[] | null }) {
  if (loadings === null) {
    return (
      <div className="border-t border-border px-4 py-3">
        <p className="text-sm text-muted-foreground">Riwayat muat gagal dimuat.</p>
      </div>
    );
  }
  if (loadings.length === 0) return null;

  return (
    <details className="border-t border-border">
      {/* Tertutup secara baku: yang dicari owner saat membuka halaman adalah saldo di
          atas. Rincian kemasan baru dibutuhkan ketika angkanya dipersoalkan. */}
      <summary className="cursor-pointer px-4 py-3 text-sm text-muted-foreground hover:text-foreground">
        <PackageOpen aria-hidden className="mr-1.5 inline size-4" />
        Riwayat muat ({loadings.length} dokumen)
      </summary>

      <div className="flex flex-col gap-3 px-4 pb-3">
        {loadings.map((loading) => (
          <div key={loading.id}>
            <p className="tabular text-xs text-muted-foreground">
              {/* Zona DOKUMEN, bukan WIB paksa: muat van dicatat di gudang, yang belum
                  tentu sezona dengan pembaca layar ini (§8). */}
              {formatDateTime(loading.loadedAt, loading.createdTz)}
            </p>
            <ul className="mt-1 flex flex-col gap-0.5">
              {loading.items.map((item, index) => (
                <li
                  key={item.id ?? `${loading.id}-${index}`}
                  className="flex items-center justify-between gap-3 text-sm text-muted-foreground"
                >
                  <span className="min-w-0 truncate">
                    {item.packageLabel || PACKAGE_TYPE_LABEL[item.packageType]}
                  </span>
                  <span className="tabular shrink-0">{formatNumber(item.qty)} pcs</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}
