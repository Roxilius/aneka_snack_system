import { and, eq, lt } from "drizzle-orm";
import { db } from "../client";
import { visitDrafts } from "../schema/visit-drafts";
import {
  visitDraftToDomain,
  visitDraftToRow,
  type VisitDraft,
} from "../mappers/visit-draft.mapper";

/**
 * DAO draf rantai kunjungan — isian layar yang harus SELAMAT dari aplikasi yang dibunuh.
 *
 * Dipakai layar dengan menulis SAAT DIKETIK (bukan saat Simpan): state React lenyap bersama
 * prosesnya, dan sales yang kehilangan tiga produk yang sudah dihitungnya akan menghitung
 * ulang rak yang sama — hitungan kedua kerap berbeda dari yang pertama.
 *
 * KONTRAK: keluaran DAO SELALU tipe DOMAIN, tak pernah bentuk row.
 */
export const visitDraftsDao = {
  /**
   * Simpan/timpa isian satu langkah. Upsert pada kunci gabungan (kunjungan, langkah) —
   * bukan hapus-lalu-sisip: fungsi ini dipanggil pada SETIAP ketukan, dan celah antara
   * hapus dan sisip adalah persis saat aplikasi bisa terbunuh tanpa meninggalkan apa pun.
   */
  save(activityId: string, step: string, payload: unknown, now: string): void {
    const row = visitDraftToRow(activityId, step, payload, now);
    db.insert(visitDrafts)
      .values(row)
      .onConflictDoUpdate({
        target: [visitDrafts.activityId, visitDrafts.step],
        set: { payload: row.payload, updatedAt: row.updatedAt },
      })
      .run();
  },

  /** Draf satu langkah, atau `null` bila belum pernah ada. */
  find(activityId: string, step: string): VisitDraft | null {
    const row = db
      .select()
      .from(visitDrafts)
      .where(and(eq(visitDrafts.activityId, activityId), eq(visitDrafts.step, step)))
      .get();
    return row ? visitDraftToDomain(row) : null;
  },

  /**
   * Buang draf SATU langkah — dipanggil setelah langkah itu berhasil masuk antrean/terkirim.
   *
   * Wajib, bukan kebersihan belaka: draf yang tertinggal akan dipulihkan layar pada kunjungan
   * yang dokumennya SUDAH ada, isian lama muncul kembali di atasnya, dan sales yang mengira
   * kiriman pertamanya gagal menekan Simpan sekali lagi — satu kunjungan, dua dokumen.
   * Langkah LAIN sengaja tidak ikut dibuang: menekan kembali harus tetap memajang isiannya.
   */
  clearStep(activityId: string, step: string): void {
    db
      .delete(visitDrafts)
      .where(and(eq(visitDrafts.activityId, activityId), eq(visitDrafts.step, step)))
      .run();
  },

  /**
   * Buang SELURUH draf satu kunjungan — dipanggil saat kunjungan ditutup (checkout) atau
   * dibatalkan.
   *
   * Alasan yang sama dengan {@link clearStep}, hanya berlingkup kunjungan: rantainya sudah
   * selesai, dan draf yang tertinggal akan menawarkan sales melanjutkan kunjungan yang
   * dokumennya sudah terbit.
   */
  clearVisit(activityId: string): void {
    db.delete(visitDrafts).where(eq(visitDrafts.activityId, activityId)).run();
  },

  /**
   * Buang draf yang lebih tua dari `batasIso` — penyapu draf YATIM.
   *
   * <b>Kenapa penyapu berbasis umur, bukan penghapusan yang tepat sasaran.</b> `clearVisit`
   * menuntut ada yang memanggilnya, dan justru kunjungan yang dibatalkan dari kantor
   * (`POST /activities/{id}/cancel`, §7.4) tidak pernah melewati satu pun layar di perangkat
   * ini. Drafnya karena itu menetap selamanya tanpa ada yang menjemputnya.
   *
   * Alternatifnya — membuang draf milik activity yang hilang dari jawaban server — ditolak
   * pemilik proyek dan memang lebih berbahaya: satu penyegaran yang terpotong akan membuang
   * ketikan yang masih dibutuhkan, dan ketikan itu tak bisa dipulihkan dari mana pun.
   *
   * Ambang harinya sengaja LONGGAR (lihat pemanggilnya). Draf hanya bernilai selama
   * kunjungannya masih dikerjakan; yang berumur seminggu sudah pasti bukan pekerjaan hari
   * ini, sedangkan trip panjang tetap aman.
   */
  sweepOlderThan(batasIso: string): void {
    db.delete(visitDrafts).where(lt(visitDrafts.updatedAt, batasIso)).run();
  },
};

export type { VisitDraft };
