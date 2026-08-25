import { and, eq } from "drizzle-orm";
import type { Receipt } from "@anekasnack/types";
import { db } from "../client";
import { receipts } from "../schema/receipts";
import { receiptsToDomain, receiptToRow } from "../mappers/receipts.mapper";

/**
 * DAO cache kuitansi lapangan (§8.5).
 *
 * Dua penulis, dan bedanya menentukan kebenaran layar: {@link replaceFromSync} membawa
 * kuitansi sebagaimana KANTOR mengetahuinya, {@link insertPending} membawa yang baru dicatat
 * sales dan belum terkirim. Yang kedua ada karena sales berdiri di depan orang yang baru
 * saja menyerahkan uang — layar yang kosong sampai ada sinyal akan membuatnya mencatat dua
 * kali.
 *
 * KONTRAK: keluaran DAO SELALU tipe DOMAIN, tak pernah bentuk row.
 */
export const receiptsDao = {
  /** Query seluruh kuitansi — belum dieksekusi, untuk `useLiveQuery`. */
  allQuery() {
    return db.select().from(receipts);
  },

  toDomain: receiptsToDomain,

  /**
   * Kuitansi milik satu outlet, terbaru lebih dulu.
   *
   * Kuitansi `VOID` IKUT: yang dibatalkan kantor tetap harus terlihat, sebab sales yang
   * mengira uangnya sudah tercatat justru perlu tahu bahwa catatannya dicabut.
   */
  byOutlet(outletId: string): Receipt[] {
    return receiptsToDomain(
      db.select().from(receipts).where(eq(receipts.outletId, outletId)).all(),
    ).sort((a, b) => (b.receivedAt ?? "").localeCompare(a.receivedAt ?? ""));
  },

  /**
   * Ganti potret kuitansi dengan muatan `/sync/pull` — kuitansi trip BERJALAN (§15.1).
   *
   * Baris `synced = false` TIDAK dibuang: kuitansi yang dicatat di daerah tanpa sinyal akan
   * lenyap dari layar bila sinkron sempat jalan sekejap sebelum antreannya terkirim, dan
   * yang hilang di sana adalah bukti bahwa uangnya pernah diterima.
   */
  replaceFromSync(items: Receipt[]): void {
    db.delete(receipts).where(eq(receipts.synced, true)).run();
    for (const receipt of items) {
      // Buang-lalu-sisipkan per id: baris optimistic BERBAGI id dengan versi servernya
      // (id-nya memang dibuat perangkat), jadi tanpa ini penyisipan menabrak primary key.
      db.delete(receipts).where(eq(receipts.id, receipt.id)).run();
      db.insert(receipts).values(receiptToRow(receipt)).run();
    }
  },

  /** Kuitansi yang lahir dari layar Pembayaran — ditandai belum tersinkron. */
  insertPending(receipt: Receipt): void {
    db.delete(receipts).where(eq(receipts.id, receipt.id)).run();
    db.insert(receipts).values(receiptToRow(receipt, false)).run();
  },

  /**
   * Buang kuitansi optimistic yang entri antreannya DIBATALKAN.
   *
   * Disaring `synced = false` — pagarnya memang tepat di sini: yang dibuang adalah kuitansi
   * yang belum pernah dilihat server. Yang SUDAH dikenal kantor tak boleh lenyap dari
   * perangkat lewat jalur ini; pembatalannya wewenang owner (`POST /receipts/{id}/void`).
   */
  removePending(id: string): void {
    db.delete(receipts).where(and(eq(receipts.id, id), eq(receipts.synced, false))).run();
  },

  find(id: string): Receipt | null {
    return receiptsToDomain(db.select().from(receipts).where(eq(receipts.id, id)).all())[0] ?? null;
  },
};
