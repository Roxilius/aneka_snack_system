import { Boxes, PackageOpen } from "lucide-react";
import type { StockBalance, VanLoading } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { PACKAGE_TYPE_LABEL, vanStockRows, type VanStockRow } from "../packing";

/**
 * Isi van SEKARANG + riwayat muatnya.
 *
 * Ada karena sebelumnya isi van tidak terlihat di layar mana pun — dan itulah yang
 * membuat dua hal terasa rusak padahal bukan: staf gudang yang memuat susulan tidak tahu
 * van sudah berisi apa, dan owner yang gagal menutup trip tidak tahu berapa pcs yang
 * masih menahannya.
 *
 * **Dua daftar, bukan satu**, karena keduanya menjawab pertanyaan yang berbeda:
 * - **Saldo** menjawab "sekarang ada apa di van" — sudah dikurangi penjualan dan
 *   pengembalian, dan inilah yang dibaca guard tutup trip.
 * - **Riwayat muat** menjawab "apa yang pernah dinaikkan, dalam kemasan mana" — stok
 *   mengagregasi per (produk, kondisi), sehingga label kardus hilang di sana. Label itu
 *   yang dicocokkan orang terhadap barang fisik.
 *
 * Menyatukannya jadi satu tabel akan memaksa salah satu pertanyaan dijawab dengan angka
 * milik pertanyaan yang lain.
 */
export function VanContentsCard({
  stock,
  loadings,
}: {
  /** `null` = gagal dimuat. Berbeda dari `[]`, yang berarti van memang kosong. */
  stock: StockBalance[] | null;
  loadings: VanLoading[] | null;
}) {
  const rows = stock ? vanStockRows(stock) : null;
  const totalPcs = rows?.reduce((sum, row) => sum + row.qty, 0) ?? null;

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <Boxes aria-hidden className="size-4 text-muted-foreground" />
          Isi van sekarang
        </h2>
        <p className="text-sm text-muted-foreground">
          {/* "—" saat gagal dimuat, BUKAN 0: van kosong adalah keadaan yang sah dan
              punya akibat nyata (trip boleh ditutup), jadi menampilkannya karena
              permintaan gagal akan menyesatkan tepat pada keputusan itu. */}
          <span className="tabular font-medium text-foreground">
            {totalPcs === null ? "—" : formatNumber(totalPcs)}
          </span>{" "}
          pcs
        </p>
      </header>

      <div className="px-4 py-3">
        {rows === null ? (
          <p className="text-sm text-muted-foreground">
            Saldo van gagal dimuat. Angka di atas tidak bisa dipercaya sampai halaman ini
            dimuat ulang.
          </p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Van kosong — belum ada barang yang dimuat, atau seluruhnya sudah dikembalikan.
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {rows.map((row) => (
              <VanStockLine key={`${row.productId}|${row.condition}`} row={row} />
            ))}
          </ul>
        )}
      </div>

      <VanLoadingHistory loadings={loadings} />
    </section>
  );
}

function VanStockLine({ row }: { row: VanStockRow }) {
  return (
    <li className="flex items-center justify-between gap-3 text-sm">
      <span className="min-w-0 truncate">
        {row.productName}
        {/* Kondisi disebut HANYA bila bukan GOOD. Menuliskannya di setiap baris membuat
            yang rusak — satu-satunya yang menuntut tindakan — tenggelam di antara
            belasan baris berlabel sama. */}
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
      {/* Tertutup secara baku: yang dibutuhkan saat membuka halaman adalah saldo di atas.
          Riwayat kemasan dicari hanya ketika ada barang yang tidak cocok saat dihitung. */}
      <summary className="cursor-pointer px-4 py-3 text-sm text-muted-foreground hover:text-foreground">
        <PackageOpen aria-hidden className="mr-1.5 inline size-4" />
        Riwayat muat ({loadings.length} dokumen)
      </summary>

      <div className="flex flex-col gap-3 px-4 pb-3">
        {loadings.map((loading) => (
          <div key={loading.id}>
            <p className="text-xs text-muted-foreground">
              {/* Zona dokumen, bukan WIB paksa: muat van dicatat DI GUDANG, dan jamnya
                  harus sama dengan yang dilihat pencatatnya (§8). */}
              <span className="tabular">
                {formatDateTime(loading.loadedAt, loading.createdTz)}
              </span>
            </p>
            <ul className="mt-1 flex flex-col gap-0.5">
              {loading.items.map((item, index) => (
                <li
                  key={item.id ?? `${loading.id}-${index}`}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="min-w-0 truncate text-muted-foreground">
                    {item.packageLabel || PACKAGE_TYPE_LABEL[item.packageType]}
                  </span>
                  <span className="tabular shrink-0 text-muted-foreground">
                    {formatNumber(item.qty)} pcs
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}
