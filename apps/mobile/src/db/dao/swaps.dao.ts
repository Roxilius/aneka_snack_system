import { and, eq } from "drizzle-orm";
import type { Swap } from "@anekasnack/types";
import { db } from "../client";
import { swaps } from "../schema/swaps";
import { swapsToDomain, swapToRow } from "../mappers/swaps.mapper";

/**
 * DAO cache tukar barang (§11.5).
 *
 * Dua penulis, dan bedanya menentukan kebenaran layar: {@link replaceFromSync} membawa
 * penukaran sebagaimana KANTOR mengetahuinya, {@link insertPending} membawa yang baru dicatat
 * sales dan belum terkirim. Yang kedua ada karena sales berdiri di depan pemilik toko yang
 * barangnya baru saja ditukar — layar yang kosong sampai ada sinyal akan membuatnya mencatat
 * dua kali, dan penukaran ganda mengeluarkan barang dari van dua kali pula.
 *
 * KONTRAK: keluaran DAO SELALU tipe DOMAIN, tak pernah bentuk row.
 */
export const swapsDao = {
  /** Query seluruh penukaran — belum dieksekusi, untuk `useLiveQuery`. */
  allQuery() {
    return db.select().from(swaps);
  },

  toDomain: swapsToDomain,

  /** Penukaran satu kunjungan, terbaru lebih dulu. */
  byActivity(activityId: string): Swap[] {
    return swapsToDomain(
      db.select().from(swaps).where(eq(swaps.activityId, activityId)).all(),
    ).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  },

  /** Penukaran satu outlet, terbaru lebih dulu — riwayat yang dibuka saat outlet menyanggah. */
  byOutlet(outletId: string): Swap[] {
    return swapsToDomain(
      db.select().from(swaps).where(eq(swaps.outletId, outletId)).all(),
    ).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  },

  /**
   * Ganti potret penukaran dengan muatan `/sync/pull` — swap trip BERJALAN (§15.1).
   *
   * Baris `synced = false` TIDAK dibuang: penukaran yang dicatat di daerah tanpa sinyal akan
   * lenyap dari layar bila sinkron sempat jalan sekejap sebelum antreannya terkirim, dan yang
   * hilang di sana adalah bukti bahwa barangnya pernah diganti.
   */
  replaceFromSync(items: Swap[]): void {
    db.delete(swaps).where(eq(swaps.synced, true)).run();
    for (const swap of items) {
      // Buang-lalu-sisipkan per id: baris optimistic BERBAGI id dengan versi servernya
      // (id-nya memang dibuat perangkat), jadi tanpa ini penyisipan menabrak primary key.
      db.delete(swaps).where(eq(swaps.id, swap.id)).run();
      db.insert(swaps).values(swapToRow(swap)).run();
    }
  },

  /** Penukaran yang lahir dari layar Tukar barang — ditandai belum tersinkron. */
  insertPending(swap: Swap): void {
    db.delete(swaps).where(eq(swaps.id, swap.id)).run();
    db.insert(swaps).values(swapToRow(swap, false)).run();
  },

  /**
   * Buang penukaran optimistic yang entri antreannya DIBATALKAN.
   *
   * Disaring `synced = false` — pagarnya memang tepat di sini: yang dibuang adalah penukaran
   * yang belum pernah dilihat server. Yang SUDAH dikenal kantor tak boleh lenyap dari
   * perangkat lewat jalur ini; koreksinya lewat opname van, seperti dokumen lapangan lain
   * yang menggerakkan stok.
   */
  removePending(id: string): void {
    db.delete(swaps).where(and(eq(swaps.id, id), eq(swaps.synced, false))).run();
  },

  find(id: string): Swap | null {
    return swapsToDomain(db.select().from(swaps).where(eq(swaps.id, id)).all())[0] ?? null;
  },
};
