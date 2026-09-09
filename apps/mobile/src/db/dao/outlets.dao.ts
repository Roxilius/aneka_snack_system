import type { Outlet } from "@anekasnack/types";
import { and, eq, lt, notInArray } from "drizzle-orm";
import { db } from "../client";
import { outlets } from "../schema/outlets";
import { outletToRow, outletsToDomain } from "../mappers/outlets.mapper";

/**
 * DAO cache outlet yang di-assign ke sales (dari `/sync/pull`).
 *
 * Harga TIDAK lagi di sini: outlet hanya membawa `priceCodeId`, dan isinya milik
 * `priceCodesDao` (§4.6). DAO yang dulu memegang `outlet_product_prices` ikut hilang
 * bersama tabelnya.
 *
 * KONTRAK: yang keluar dari DAO adalah tipe DOMAIN, bukan `OutletRow`. Satu-satunya
 * pengecualian adalah `*Query()` — `useLiveQuery` menuntut query builder yang belum
 * dieksekusi; pemanggilnya WAJIB melewatkan hasilnya ke `toDomain()`.
 */
export const outletsDao = {
  /** Query outlet yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  outletsQuery() {
    return db.select().from(outlets);
  },

  /**
   * Outlet yang barisnya masih LOKAL — `POST /outlets`-nya belum tersusul `/sync/pull`.
   * Query yang BELUM dieksekusi, sama seperti `outletsQuery()`.
   */
  localOutletsQuery() {
    return db.select().from(outlets).where(eq(outlets.synced, false));
  },

  /** Row hasil `outletsQuery()` / `localOutletsQuery()` → domain. Dipakai hook reaktif. */
  toDomain: outletsToDomain,

  list(): Outlet[] {
    return outletsToDomain(this.outletsQuery().all());
  },

  upsertMany(items: Outlet[]): void {
    for (const outlet of items) {
      const row = outletToRow(outlet);
      db.insert(outlets).values(row).onConflictDoUpdate({ target: outlets.id, set: row }).run();
    }
  },

  /**
   * Potret `/sync/pull` — lihat alasan lengkapnya di `catalog.dao.replaceProducts`.
   *
   * Di tabel ini pagar `synced = false` bukan kehati-hatian teoretis: outlet yang
   * didaftarkan sales dari lapangan (UC-S-05) hidup di sini sebagai baris lokal sampai
   * `POST /outlets` terkirim. Menghapusnya berarti membuang calon pelanggan yang baru
   * ditemukan, dan tidak ada tempat lain untuk memulihkannya.
   */
  replaceAll(items: Outlet[]): void {
    this.upsertMany(items);
    const ids = items.map((outlet) => outlet.id);
    db.delete(outlets)
      .where(and(eq(outlets.synced, true), ids.length ? notInArray(outlets.id, ids) : undefined))
      .run();
  },

  count(): number {
    return this.outletsQuery().all().length;
  },

  /**
   * Baris outlet yang lahir di PERANGKAT (UC-S-05) — `synced = false`.
   *
   * Penandanya bukan kosmetik: pagar di `replaceAll` di atas memakainya untuk tidak
   * menyapu outlet yang `POST /outlets`-nya belum terkirim, dan layar memakainya untuk
   * mengatakan "belum tersinkron" alih-alih memajang baris yang tak bisa dibedakan dari
   * outlet yang sudah dikenal kantor.
   *
   * Idnya datang dari klien (pola J8), jadi begitu kirimannya mendarat, `/sync/pull`
   * berikutnya menimpa baris INI — bukan menambah baris kedua yang kembar.
   */
  insertLocal(outlet: Outlet, sekarang: string): void {
    const row = outletToRow(outlet, false, sekarang);
    db.insert(outlets).values(row).onConflictDoUpdate({ target: outlets.id, set: row }).run();
  },

  /**
   * Buang baris lokal — dipakai saat entri antreannya DIBATALKAN sales.
   *
   * Pagar `synced = false` WAJIB: id yang sama bisa saja sudah berganti menjadi baris
   * milik server bila kirimannya ternyata sudah mendarat, dan menghapusnya di situ berarti
   * membuang outlet yang sah dari perangkat sampai sinkron berikutnya.
   */
  removeLocal(id: string): void {
    db.delete(outlets)
      .where(and(eq(outlets.id, id), eq(outlets.synced, false)))
      .run();
  },

  /**
   * Buang baris LOKAL yang sudah terlantar — lihat `sapuOutletTerlantar` di `sync/engine`.
   *
   * DUA syarat, dan keduanya wajib: barisnya lebih tua dari `batas`, DAN idnya tidak lagi
   * ditunggu entri antrean mana pun. Yang pertama saja akan membuang outlet yang kirimannya
   * memang lama tertahan tanpa sinyal; yang kedua saja akan membuangnya tepat di antara
   * push yang berhasil dan pull yang belum sempat menyusul.
   *
   * Baris tanpa `localCreatedAt` tidak pernah tersapu: ia datang dari server, dan penyapu
   * ini bukan tempat memutuskan nasib data kantor.
   */
  sweepLocalOlderThan(batas: string, mengantre: ReadonlySet<string>): void {
    const kandidat = db
      .select()
      .from(outlets)
      .where(and(eq(outlets.synced, false), lt(outlets.localCreatedAt, batas)))
      .all();
    for (const row of kandidat) {
      if (mengantre.has(row.id)) continue;
      db.delete(outlets).where(eq(outlets.id, row.id)).run();
    }
  },
};
