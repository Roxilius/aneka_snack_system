import { eq } from "drizzle-orm";
import { db } from "../client";
import { syncMeta } from "../schema/sync-meta";

const SYNCED_AT = "syncedAt";

/**
 * Price code yang menghargai penjualan WALK-IN (26 Agu 2026).
 *
 * <b>Menumpang tabel ini alih-alih menuntut kolomnya sendiri</b>, dan itu memang bentuk yang
 * benar untuknya: ia SATU nilai untuk seluruh perangkat, datang dari `/sync/pull`, dan tak
 * punya baris lain untuk ditemani. Kunci-nilai adalah bentuk yang tepat bagi setelan tunggal
 * — tabel satu-baris hanya menambah migrasi tanpa menambah satu pun jawaban.
 */
const WALK_IN_PRICE_CODE = "walkInPriceCodeId";

/**
 * Kunci penunjuk "langkah tempat sales terakhir berada" pada satu kunjungan.
 *
 * Per KUNJUNGAN, bukan satu penunjuk global: sales mengerjakan beberapa outlet dalam satu
 * trip, dan penunjuk global akan mengembalikannya ke langkah milik outlet yang SUDAH
 * ditutup — di depan toko yang salah, dengan draf yang bukan miliknya.
 *
 * Nilainya nama langkah yang sama dengan `step` di `visit_drafts`; keduanya sengaja
 * terpisah karena menjawab hal berbeda: tabel draf tahu APA yang sudah diketik di tiap
 * langkah, kunci ini tahu DI MANA rantai harus dilanjutkan setelah aplikasi mati.
 */
const visitStepKey = (activityId: string) => `visit.step.${activityId}`;

export const syncMetaDao = {
  get(key: string): string | null {
    const row = db.select().from(syncMeta).where(eq(syncMeta.key, key)).get();
    return row?.value ?? null;
  },

  set(key: string, value: string): void {
    db.insert(syncMeta).values({ key, value }).onConflictDoUpdate({ target: syncMeta.key, set: { value } }).run();
  },

  getSyncedAt(): string | null {
    return this.get(SYNCED_AT);
  },

  setSyncedAt(value: string): void {
    this.set(SYNCED_AT, value);
  },

  /** Query price code walk-in yang BELUM dieksekusi — bentuk untuk `useLiveQuery`. */
  walkInPriceCodeQuery() {
    return db.select().from(syncMeta).where(eq(syncMeta.key, WALK_IN_PRICE_CODE));
  },

  /**
   * Id price code walk-in; `null` bila server memang tak punya satu.
   *
   * `null` BUKAN kegagalan: owner boleh menghapus atau menonaktifkan price code itu, dan
   * jawabannya sama dengan yang diberikan server — harga dasar produk (§4.6 aturan 3).
   */
  getWalkInPriceCodeId(): string | null {
    return this.get(WALK_IN_PRICE_CODE);
  },

  /**
   * Simpan/hapus id-nya dari muatan sinkron.
   *
   * `null` benar-benar MENGHAPUS barisnya, bukan menyimpan string "null": price code yang
   * dicabut owner harus berhenti dipakai perangkat, dan nilai yang tertinggal akan membuat
   * resolver mencari daftar harga yang tak lagi ikut terkirim — lalu diam-diam jatuh ke harga
   * dasar tanpa satu pun tanda bahwa setelannya sudah berubah.
   */
  setWalkInPriceCodeId(value: string | null): void {
    if (value) this.set(WALK_IN_PRICE_CODE, value);
    else db.delete(syncMeta).where(eq(syncMeta.key, WALK_IN_PRICE_CODE)).run();
  },

  /** Langkah terakhir kunjungan ini, atau `null` bila rantainya belum pernah dibuka. */
  getVisitStep(activityId: string): string | null {
    return this.get(visitStepKey(activityId));
  },

  /**
   * Catat langkah yang sedang dibuka — dipanggil saat layar rantai kunjungan TAMPIL,
   * bukan saat langkah itu selesai: yang dicari setelah aplikasi mati adalah tempat sales
   * BERADA, dan langkah yang baru diketik separuh tak pernah sempat menyelesaikan apa pun.
   */
  setVisitStep(activityId: string, step: string): void {
    this.set(visitStepKey(activityId), step);
  },

  /**
   * Buang penunjuknya — dipanggil bersama `visitDraftsDao.clearVisit`, saat kunjungan
   * ditutup atau dibatalkan.
   *
   * Penunjuk yang tertinggal akan melempar sales kembali ke tengah rantai kunjungan yang
   * dokumennya sudah terbit, dan drafnya sudah tak ada lagi di sana untuk menerangkannya.
   */
  clearVisitStep(activityId: string): void {
    db.delete(syncMeta).where(eq(syncMeta.key, visitStepKey(activityId))).run();
  },
};
