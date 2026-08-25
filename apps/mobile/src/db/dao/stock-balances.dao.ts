import { and, asc, eq } from "drizzle-orm";
import type { StockBalance } from "@anekasnack/types";
import { db } from "../client";
import { stockBalances } from "../schema/stock-balances";
import { stockBalanceToRow, stockBalancesToDomain } from "../mappers/stock-balances.mapper";

/**
 * DAO cache saldo stok (§5.3) — sumber layar "Muatan van" dan kartu muatan di Beranda.
 *
 * Dua bentuk penulis, dan bedanya menentukan: {@link stockBalancesDao.replaceForLocation}
 * menulis apa yang DIKATAKAN server, {@link stockBalancesDao.applyDelta} menulis akibat
 * dokumen yang BELUM diketahui server. Yang kedua ditambahkan 22 Agu 2026; sebelumnya potret
 * ini hanya bisa dibaca, sehingga sales yang offline seharian membawa angka yang salah di
 * dua arah sejak kunjungan KEDUA — barang yang sudah diserahkan masih terhitung ada, dan
 * barang retur belum terhitung kembali.
 *
 * KONTRAK: keluaran DAO SELALU tipe DOMAIN, tak pernah bentuk row.
 */

/**
 * Satu perubahan saldo. `delta` boleh negatif (barang keluar van).
 *
 * Sengaja TIDAK memakai tipe port milik `core/` walau bentuknya kebetulan sama — alasan yang
 * sama dengan adanya `adapters/field-docs.ts`: DAO tidak mengenal port, dan yang mempertemukan
 * keduanya adalah adapter, di satu tempat, saat kompilasi.
 *
 * TIDAK diekspor: adapter memanggil `applyDelta` dengan tipe port-nya sendiri (cocok secara
 * struktural), dan tipe yang keluar dari berkas `*.dao` adalah jalan yang dulu dipakai bentuk
 * tabel untuk menembus pagar `db/` (lihat catatan zone deep-import di eslint.config.js).
 */
interface StockBalanceDelta {
  productId: string;
  /** `GOOD` | `OBBF` | `SPOILED`. */
  condition: string;
  delta: number;
}
export const stockBalancesDao = {
  /**
   * Query saldo SATU lokasi yang belum dieksekusi — bentuk yang dibutuhkan `useLiveQuery`.
   *
   * Disaring per lokasi, berbeda dari `activitiesQuery()` yang sengaja tidak menyaring:
   * di sini penyaringan yang salah bukan sekadar baris berlebih, ia saldo GUDANG yang
   * ikut terbaca sebagai isi van. Pemanggilnya WAJIB melewatkan `deps: [locationId]` ke
   * `useLiveQuery`, kalau tidak langganan tetap menempel pada van trip sebelumnya.
   */
  balancesQuery(locationId: string) {
    return db
      .select()
      .from(stockBalances)
      .where(eq(stockBalances.locationId, locationId))
      .orderBy(asc(stockBalances.productName), asc(stockBalances.condition));
  },

  /** Row hasil `balancesQuery()` → domain. Dipakai hook reaktif. */
  toDomain: stockBalancesToDomain,

  listByLocation(locationId: string): StockBalance[] {
    return stockBalancesToDomain(this.balancesQuery(locationId).all());
  },

  /**
   * Potret saldo SATU lokasi: baris lokasi itu dibuang lebih dulu, lalu diisi ulang.
   *
   * Bukan `upsertMany`, dan bedanya menentukan di layar ini. Van yang dikosongkan saat
   * trip ditutup, atau produk yang habis terjual, TIDAK lagi punya baris di respons —
   * dengan upsert, baris lama menetap di perangkat dan sales membaca van yang masih
   * berisi barang yang sudah tidak ada. Kesalahan itu tidak terlihat sampai ada outlet
   * yang dijanjikan barang.
   *
   * Cakupannya dibatasi per lokasi: saldo lokasi lain tidak ikut terhapus oleh jawaban
   * yang memang tidak menyebutnya.
   */
  replaceForLocation(locationId: string, items: StockBalance[]): void {
    db.delete(stockBalances).where(eq(stockBalances.locationId, locationId)).run();
    for (const balance of items) {
      db.insert(stockBalances).values(stockBalanceToRow(balance)).run();
    }
  },

  /**
   * Geser saldo SATU lokasi sebesar delta tiap (produk, kondisi) — penulisan OPTIMISTIC.
   *
   * Dipanggil saat dokumen yang menggerakkan stok masuk ANTREAN, bukan saat server
   * menjawabnya. Tanpa ini potret di perangkat salah di dua arah selama sales offline, dan
   * keduanya berakhir di pagar `create-quotation`: barang yang sudah diserahkan masih
   * terhitung ada (slip berikutnya meloloskan barang yang tidak ada di van), dan barang
   * retur belum terhitung kembali (slip berikutnya ditolak padahal barangnya ada).
   * Penyegaran berikutnya menimpanya lewat `replaceForLocation` — di situlah kebenarannya.
   *
   * <b>Baris yang jatuh ke nol DIBIARKAN, tidak dihapus.</b> "Nol" dan "tidak pernah ada"
   * dibaca berbeda: layar Muatan van memakai baris ber-qty nol untuk mengatakan produk itu
   * HABIS, dan itu justru peringatan yang dicarinya (lihat `saldoHampirHabis`).
   *
   * Sebaliknya delta NOL tidak melahirkan baris baru: balance stock mengirim ketiga
   * kondisi sekaligus, dan baris `SPOILED` bernilai nol untuk produk yang tak pernah rusak
   * adalah baris karangan — ia akan memajang kondisi yang tak pernah ada di van itu.
   */
  applyDelta(locationId: string, deltas: readonly StockBalanceDelta[]): void {
    // Dibaca SEKALI, bukan per baris baru: keterangan lokasi sama untuk seluruh delta, dan
    // satu balance stock bisa melahirkan tiga baris baru sekaligus.
    let lokasi: { name: string | null; type: string | null } | null = null;

    for (const { productId, condition, delta } of deltas) {
      if (delta === 0) continue;

      const kunci = and(
        eq(stockBalances.locationId, locationId),
        eq(stockBalances.productId, productId),
        eq(stockBalances.condition, condition),
      );
      const [existing] = db.select().from(stockBalances).where(kunci).all();

      if (existing) {
        // Hanya `qty` yang bergeser: `productName`/`locationName`/`lastMovementAt` milik
        // server, dan menimpanya dengan tebakan lokal menghapus keterangan yang benar.
        db.update(stockBalances).set({ qty: existing.qty + delta }).where(kunci).run();
        continue;
      }

      /*
       * Pasangan yang belum punya baris — lazimnya retur kondisi baru: barang bagus yang
       * pulang sebagai OBBF/rusak masuk van dengan kondisi BARUNYA (J15), dan van itu bisa
       * belum pernah memuat kondisi tersebut.
       *
       * Namanya DITUMPANG dari baris tetangga, tidak dikarang: nama produk dari baris produk
       * yang sama di lokasi mana pun, nama lokasi dari baris mana pun di lokasi ini. Bila
       * memang belum ada tetangganya, kolomnya dibiarkan NULL — layar sudah wajib punya
       * cadangan untuk nama yang kosong (lihat catatan di schema), sedangkan nama karangan
       * akan terbaca sebagai nama yang benar.
       *
       * `lastMovementAt` NULL pula: kolom itu menyebut kapan SERVER terakhir mencatat
       * gerakan, dan mengisinya dengan jam perangkat membuat baris yang belum pernah sampai
       * ke server mengaku sudah tercatat di sana.
       */
      lokasi ??= keteranganLokasi(locationId);
      db
        .insert(stockBalances)
        .values({
          productId,
          locationId,
          condition,
          productName: namaProduk(productId),
          locationName: lokasi.name,
          locationType: lokasi.type,
          qty: delta,
          lastMovementAt: null,
        })
        .run();
    }
  },
};

/** Nama produk dari baris mana pun yang sudah mengenalnya; `null` bila belum ada. */
function namaProduk(productId: string): string | null {
  return (
    db
      .select()
      .from(stockBalances)
      .where(eq(stockBalances.productId, productId))
      .all()
      .find((row) => row.productName)?.productName ?? null
  );
}

/** Keterangan lokasi dari baris tetangga di lokasi yang sama; `null` bila belum ada. */
function keteranganLokasi(locationId: string): { name: string | null; type: string | null } {
  const rows = db
    .select()
    .from(stockBalances)
    .where(eq(stockBalances.locationId, locationId))
    .all();
  return {
    name: rows.find((row) => row.locationName)?.locationName ?? null,
    type: rows.find((row) => row.locationType)?.locationType ?? null,
  };
}
