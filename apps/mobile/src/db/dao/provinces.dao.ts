import type { SyncProvince } from "@anekasnack/types";
import { notInArray } from "drizzle-orm";
import { db } from "../client";
import { provinces } from "../schema/provinces";
import { provinceToRow, provincesToDomain } from "../mappers/provinces.mapper";

/**
 * DAO cache provinsi (dari `/sync/pull`) — pemasok pemilih provinsi pada form outlet baru.
 *
 * KONTRAK: yang keluar dari DAO adalah tipe DOMAIN, bukan `ProvinceRow`. Satu-satunya
 * pengecualian adalah `provincesQuery()` — `useLiveQuery` menuntut query builder yang
 * belum dieksekusi; pemanggilnya WAJIB melewatkan hasilnya ke `toDomain()`.
 */
export const provincesDao = {
  /** Query provinsi yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  provincesQuery() {
    return db.select().from(provinces).orderBy(provinces.name);
  },

  /** Row hasil `provincesQuery()` → domain. Dipakai hook reaktif. */
  toDomain: provincesToDomain,

  list(): SyncProvince[] {
    return provincesToDomain(this.provincesQuery().all());
  },

  /**
   * Potret `/sync/pull` — lihat alasan lengkapnya di `catalog.dao.replaceProducts`.
   *
   * TANPA pagar `synced` seperti di `outletsDao.replaceAll`: tabel ini tak pernah punya
   * baris lokal. Provinsi yang dinonaktifkan owner memang harus lenyap dari pemilih,
   * sebab ia tidak boleh lagi dipilih pada outlet baru — dan nama provinsi outlet LAMA
   * tetap terbaca dari `outlets.province_name` yang sudah didenormalisasi.
   *
   * Muatan KOSONG tidak menghapus apa pun: `in ()` kosong bukan SQL yang sah, dan potret
   * kosong pada tabel yang isinya sama untuk semua orang jauh lebih mungkin berarti
   * backend belum memasang bagian itu daripada berarti Indonesia kehilangan provinsinya.
   */
  replaceAll(items: SyncProvince[]): void {
    if (items.length === 0) return;
    for (const province of items) {
      const row = provinceToRow(province);
      db.insert(provinces).values(row).onConflictDoUpdate({ target: provinces.id, set: row }).run();
    }
    db.delete(provinces)
      .where(
        notInArray(
          provinces.id,
          items.map((p) => p.id),
        ),
      )
      .run();
  },
};
