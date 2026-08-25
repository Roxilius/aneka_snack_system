import { and, eq } from "drizzle-orm";
import type { FocTransaction } from "@anekasnack/types";
import { db } from "../client";
import { focTransactions } from "../schema/foc";
import { focListToDomain, focToRow } from "../mappers/foc.mapper";

/**
 * DAO cache barang gratis / FOC (§10.A).
 *
 * Dua penulis, dan bedanya menentukan kebenaran layar: {@link replaceFromSync} membawa
 * pemberian sebagaimana KANTOR mengetahuinya, {@link insertPending} membawa yang baru
 * dicatat sales dan belum terkirim. Yang kedua ada karena sales berdiri di depan orang yang
 * baru saja menerima barangnya — layar yang kosong sampai ada sinyal akan membuatnya
 * mencatat dua kali.
 *
 * KONTRAK: keluaran DAO SELALU tipe DOMAIN, tak pernah bentuk row.
 */
export const focDao = {
  /** Query seluruh FOC — belum dieksekusi, untuk `useLiveQuery`. */
  allQuery() {
    return db.select().from(focTransactions);
  },

  toDomain: focListToDomain,

  /** FOC yang lahir di satu kunjungan, terlama lebih dulu — urutan pemberiannya. */
  byActivity(activityId: string): FocTransaction[] {
    return focListToDomain(
      db.select().from(focTransactions).where(eq(focTransactions.activityId, activityId)).all(),
    ).sort((a, b) => (a.givenAt ?? "").localeCompare(b.givenAt ?? ""));
  },

  /**
   * Ganti potret FOC dengan muatan `/sync/pull` — pemberian trip BERJALAN (§15.1).
   *
   * Baris `synced = false` TIDAK dibuang: FOC yang dicatat di daerah tanpa sinyal akan
   * lenyap dari layar bila sinkron sempat jalan sekejap sebelum antreannya terkirim.
   */
  replaceFromSync(items: FocTransaction[]): void {
    db.delete(focTransactions).where(eq(focTransactions.synced, true)).run();
    for (const foc of items) {
      // Buang-lalu-sisipkan per id: baris optimistic BERBAGI id dengan versi servernya
      // (id-nya memang dibuat perangkat), jadi tanpa ini penyisipan menabrak primary key.
      db.delete(focTransactions).where(eq(focTransactions.id, foc.id)).run();
      db.insert(focTransactions).values(focToRow(foc)).run();
    }
  },

  /** FOC yang lahir dari layar Checkout — ditandai belum tersinkron. */
  insertPending(foc: FocTransaction): void {
    db.delete(focTransactions).where(eq(focTransactions.id, foc.id)).run();
    db.insert(focTransactions).values(focToRow(foc, false)).run();
  },

  /**
   * Buang FOC optimistic yang entri antreannya DIBATALKAN.
   *
   * Disaring `synced = false` — pagarnya memang tepat di sini: yang dibuang adalah pemberian
   * yang belum pernah dilihat server. Yang SUDAH dikenal kantor tak boleh lenyap dari
   * perangkat lewat jalur ini; FOC memang tak punya pembatalan sendiri, ia ikut batal
   * bersama kunjungannya (§7.4).
   */
  removePending(id: string): void {
    db.delete(focTransactions)
      .where(and(eq(focTransactions.id, id), eq(focTransactions.synced, false)))
      .run();
  },
};
