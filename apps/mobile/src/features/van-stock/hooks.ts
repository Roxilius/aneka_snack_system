import { useMemo } from "react";
import type { StockBalance, Trip, UUID } from "@anekasnack/types";
import { catalogDao, stockBalancesDao, tripsDao } from "@/src/db/dao";
import { ringkasMuatanVan } from "@/src/db/mappers/stock-balances.mapper";
import { useLiveQuery } from "@/src/db/reactive";
import { labelProduk } from "@/src/shared/lib/product-label";

/**
 * Screen → hook → DAO. Seluruh bacaan REAKTIF terhadap SQLite, jadi saldo yang baru ditulis
 * penyegaran langsung muncul tanpa layar memegang salinannya di state.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa
 * membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan
 * menangkapnya karena memang tak ada impor yang salah.
 */

/**
 * Trip berjalan — layar ini memakainya untuk membedakan "belum ada trip" dari "van kosong".
 *
 * Berdiri sendiri, tidak diimpor dari `features/trip`: impor lintas-fitur dilarang dan
 * ditegakkan lint, sedangkan `shared/` tidak boleh mengimpor `db/`. Yang dipakai bersama
 * adalah `tripsDao` — lapisan yang memang boleh dibaca setiap fitur. Alasan lengkap pilihan
 * ini ada di `features/trip/hooks.ts`.
 */
export function useCurrentTrip(): { data: Trip | null } {
  const { data } = useLiveQuery(tripsDao.activeTripQuery());
  return { data: useMemo(() => tripsDao.toTripDomain(data)[0] ?? null, [data]) };
}

/** Referensi array kosong yang STABIL — tanpa ini `?? []` melahirkan array baru tiap render
 * dan `useMemo` di bawahnya menghitung ulang pada layar yang isinya justru tidak berubah. */
const TANPA_SALDO: StockBalance[] = [];

/** Satu produk di van, qty-nya dipisah per kondisi. */
export interface ProdukDiVan {
  productId: UUID;
  productName: string;
  good: number;
  obbf: number;
  spoiled: number;
}

/**
 * Isi van trip berjalan, dikelompokkan per PRODUK dengan qty per kondisi.
 *
 * Tiga hal yang membentuk bentuk keluarannya:
 *
 * 1. **Yang LAYAK JUAL adalah `GOOD` + `OBBF`; hanya `SPOILED` yang tidak.** `OBBF` sudah
 *    lewat best-before tapi BELUM kedaluwarsa — layak konsumsi, hanya perlu diprioritaskan
 *    (PRD §206), dan web sudah menegakkannya lewat `isSellable`. Sempat diperlakukan seperti
 *    barang rusak di sini, dan akibatnya tajam: sales membaca muatan vannya lebih sedikit
 *    daripada isinya lalu menolak pesanan yang sebetulnya bisa ia layani. Yang tak
 *    boleh dijual, dan kesalahannya baru ketahuan setelah kesepakatan dibuat di depan
 *    pemilik toko. Ketiganya karena itu berdiri sebagai angka terpisah, bukan satu total
 *    berketerangan.
 * 2. **Pengelompokannya di sini, bukan di SQL.** `GROUP BY` akan memaksa DAO mengembalikan
 *    bentuk yang bukan `StockBalance` — dan tipe row dilarang keluar dari `db/`. Barisnya
 *    paling banyak sebesar (katalog × 3), jadi tak ada yang dibayar untuk itu.
 * 3. **`belumPernahTersinkron` MEMBEDAKAN van kosong dari van yang belum tertarik.**
 *    Keduanya menghasilkan daftar kosong, tetapi hanya yang pertama berarti "memang tidak
 *    ada barang". Layar yang tidak membedakannya akan melaporkan van kosong kepada sales
 *    yang vannya penuh, dan itu justru terjadi pada perangkat yang baru dipasang.
 */
export function useVanStock(): {
  vanLocationId: string | null;
  produk: ProdukDiVan[];
  ringkasan: { skuLayakJual: number; pcsLayakJual: number; pcsGood: number; pcsObbf: number; pcsSpoiled: number };
  belumPernahTersinkron: boolean;
} {
  const { data: tripRows } = useLiveQuery(tripsDao.activeTripQuery());
  const vanLocationId = useMemo(
    () => tripsDao.toTripDomain(tripRows)[0]?.vanLocationId || null,
    [tripRows],
  );

  // `deps: [vanLocationId]` WAJIB — tanpa itu langganan tetap menempel pada van trip
  // SEBELUMNYA, dan layar akan memajang muatan yang sudah dikembalikan ke gudang.
  const { data: saldoRows } = useLiveQuery(
    stockBalancesDao.balancesQuery(vanLocationId ?? ""),
    [vanLocationId],
  );
  const saldo = useMemo(
    () => (vanLocationId ? stockBalancesDao.toDomain(saldoRows) : TANPA_SALDO),
    [saldoRows, vanLocationId],
  );

  const produk = useMemo(() => {
    const peta = new Map<UUID, ProdukDiVan>();
    for (const b of saldo) {
      const baris = peta.get(b.productId) ?? {
        productId: b.productId,
        // Nama produk OPSIONAL di kontrak — barisnya tetap tampil, tapi dengan cadangan
        // yang mengaku tidak tahu alih-alih judul kosong yang terbaca sebagai kartu rusak.
        // Cadangannya lewat `labelProduk` supaya kalimatnya sama persis di seluruh layar.
        productName: labelProduk(b.productName),
        good: 0,
        obbf: 0,
        spoiled: 0,
      };
      if (b.condition === "GOOD") baris.good += b.qty;
      else if (b.condition === "OBBF") baris.obbf += b.qty;
      else baris.spoiled += b.qty;
      if (b.productName) baris.productName = b.productName;
      peta.set(b.productId, baris);
    }
    return [...peta.values()].sort((a, b) => a.productName.localeCompare(b.productName, "id"));
  }, [saldo]);

  return {
    vanLocationId,
    produk,
    ringkasan: useMemo(() => ringkasMuatanVan(saldo), [saldo]),
    belumPernahTersinkron: saldo.length === 0,
  };
}

/**
 * Berapa produk di van yang sisanya sudah menyentuh ambang menipis.
 *
 * **Dihitung di perangkat, bukan ditanyakan ke backend.** Bahannya sudah ada di sini (qty
 * layak jual per produk + `lowStockThreshold` dari katalog), dan menanyakannya ke server
 * berarti angka yang paling dibutuhkan justru saat sinyal hilang jadi tidak ada. Yang
 * dihitung `GOOD` + `OBBF`; hanya `SPOILED` yang tidak menunda kebutuhan top-up, sebab
 * hanya ia yang benar-benar tak boleh dijual.
 *
 * **Aturannya hidup di SATU tempat, yaitu di sini** — bukan disalin ke layar yang
 * memajangnya. Kartu peringatan di Beranda yang menyimpang dari layar Muatan van adalah
 * kartu yang membuat sales berhenti mempercayai keduanya. Ia berada di fitur ini, bukan di
 * `dashboard`, karena yang dinilainya adalah muatan van; Beranda hanya menampilkan
 * hasilnya, dirakit di route (`features/*` dilarang saling impor).
 *
 * `produk` diminta sebagai ARGUMEN, bukan dibaca ulang lewat `useVanStock()` di dalam:
 * pemanggilnya sudah memegangnya, dan memanggil hook itu dua kali melahirkan langganan
 * SQLite kedua untuk data yang sama persis.
 */
export function useProdukHampirHabis(produk: ProdukDiVan[]): number {
  const { data: produkRows } = useLiveQuery(catalogDao.productsQuery());
  const ambang = useMemo(() => {
    const peta = new Map<string, number>();
    for (const p of catalogDao.toDomain(produkRows)) peta.set(p.id, p.lowStockThreshold);
    return peta;
  }, [produkRows]);

  return useMemo(
    () =>
      produk.filter((p) => {
        const batas = ambang.get(p.productId);
        // Produk tanpa ambang TIDAK dihitung: ambang 0 berarti "tak pernah dianggap
        // menipis", dan menebak nilainya di sini akan memunculkan peringatan palsu.
        //
        // Yang dibandingkan adalah stok LAYAK JUAL (`GOOD` + `OBBF`), bukan `GOOD` saja:
        // van yang berisi 40 pcs OBBF belum perlu top-up — barangnya masih bisa dijual,
        // hanya perlu didahulukan. Menghitung `GOOD` saja memunculkan peringatan menipis
        // untuk van yang sebenarnya masih penuh.
        return batas !== undefined && batas > 0 && p.good + p.obbf <= batas;
      }).length,
    [produk, ambang],
  );
}
