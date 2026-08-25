import { eq } from "drizzle-orm";
import { db } from "../client";
import { syncMeta } from "../schema/sync-meta";

const SYNCED_AT = "syncedAt";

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
