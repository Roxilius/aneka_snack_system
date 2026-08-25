import { eq } from "drizzle-orm";
import { db } from "../client";
import { visitBalances } from "../schema/visit-balances";
import {
  visitBalancesToDomain,
  type VisitBalanceDoc,
} from "../mappers/visit-balance.mapper";

/**
 * DAO cache dokumen balance stock — diisi `/sync/pull` (§15.1).
 *
 * Hanya punya bentuk BACA + satu penulis: dokumen balance tak pernah lahir di sini. Yang
 * dicatat sales masuk lewat OUTBOX dan baru muncul di tabel ini setelah server mengakuinya —
 * itulah sebabnya layar tetap membaca outbox untuk balance yang belum terkirim, dan tabel ini
 * untuk yang sudah. Keduanya sengaja tidak disatukan: yang satu jawaban perangkat ini, yang
 * satu jawaban kantor.
 *
 * KONTRAK: keluaran DAO SELALU tipe domain, tak pernah bentuk row.
 */
export const visitBalancesDao = {
  /** Query seluruh dokumen balance — belum dieksekusi, untuk `useLiveQuery`. */
  allQuery() {
    return db.select().from(visitBalances);
  },

  toDomain: visitBalancesToDomain,

  /** Dokumen milik satu kunjungan. Satu kunjungan boleh punya lebih dari satu. */
  byActivity(activityId: string): VisitBalanceDoc[] {
    return visitBalancesToDomain(
      db.select().from(visitBalances).where(eq(visitBalances.activityId, activityId)).all(),
    );
  },

  /**
   * Ganti potret dokumen balance dengan jawaban server.
   *
   * Dibuang SELURUHNYA lebih dulu, bukan di-upsert. Muatan `/sync/pull` berlingkup trip
   * BERJALAN, jadi dokumen trip lama memang tak ikut — dan membiarkannya menumpuk membuat
   * perangkat menyimpan riwayat yang tak pernah disegarkan lagi, yang lambat laun menyimpang
   * dari kantor tanpa satu pun tanda di layar.
   *
   * Tak ada baris optimistic yang perlu diselamatkan di sini: balance yang belum terkirim
   * hidup di OUTBOX, bukan di tabel ini.
   */
  replaceAll(items: VisitBalanceDoc[]): void {
    db.delete(visitBalances).run();
    for (const doc of items) {
      db.insert(visitBalances)
        .values({
          activityId: doc.activityId,
          quotationId: doc.quotationId,
          notes: doc.notes,
          createdAt: doc.createdAt,
          createdTz: doc.createdTz,
          returnItems: JSON.stringify(doc.returnItems),
          // Daftar kosong disimpan NULL — bentuk yang sudah dipakai kolom opsional lain.
          photoUrls: doc.photoUrls.length > 0 ? JSON.stringify(doc.photoUrls) : null,
        })
        .run();
    }
  },
};

export type { VisitBalanceDoc, VisitBalanceReturnLine } from "../mappers/visit-balance.mapper";
