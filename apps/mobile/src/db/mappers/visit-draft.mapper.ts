import type { VisitDraftInsert, VisitDraftRow } from "../schema/visit-drafts";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk draf rantai kunjungan.
 * SATU-SATUNYA titik mapping untuk tabel ini — lihat catatan di `catalog.mapper.ts`.
 * File MURNI (hanya impor tipe, tak menyentuh `db/client` maupun driver).
 *
 * Tipe domainnya tinggal DI SINI, bukan di `@anekasnack/types`: draf tak pernah menyeberang
 * ke server, jadi ia bukan DTO backend dan menaruhnya di paket kontrak akan mengiklankan
 * bentuk yang tak satu pun endpoint kenal.
 */

/** Draf satu LANGKAH satu kunjungan. `payload` = isian layar; bentuknya milik layar itu. */
export interface VisitDraft {
  activityId: string;
  step: string;
  /**
   * `null` berarti drafnya TIDAK BISA DIBACA (JSON rusak), bukan berarti isinya kosong —
   * layar yang menerimanya harus memperlakukannya seperti tak ada draf sama sekali.
   */
  payload: unknown;
  updatedAt: string;
}

/**
 * Baris draf → domain. Payload di-parse AMAN: JSON rusak menjadi `null`, tidak melempar.
 *
 * Justru draf yang rusak yang paling perlu bisa dibuka lalu dibuang — ia lahir dari aplikasi
 * yang terbunuh di TENGAH tulis, kejadian yang sama persis dengan yang membuat tabel ini ada.
 * Pembaca yang ikut melempar menjatuhkan layar tepat pada saat ia dibuka untuk dipulihkan,
 * dan sales kehilangan satu-satunya jalan membuang barisnya. Alasan yang sama dengan
 * `parseJsonArray` di `json.ts`.
 */
export function visitDraftToDomain(row: VisitDraftRow): VisitDraft {
  let payload: unknown = null;
  try {
    payload = JSON.parse(row.payload);
  } catch {
    payload = null;
  }
  return {
    activityId: row.activityId,
    step: row.step,
    payload,
    updatedAt: row.updatedAt,
  };
}

export function visitDraftsToDomain(rows: VisitDraftRow[]): VisitDraft[] {
  return rows.map(visitDraftToDomain);
}

export function visitDraftToRow(
  activityId: string,
  step: string,
  payload: unknown,
  updatedAt: string,
): VisitDraftInsert {
  /*
   * `JSON.stringify(undefined)` mengembalikan `undefined`, dan kolomnya NOT NULL — tanpa
   * jatuh-balik ini, layar yang menyimpan state yang kebetulan belum terisi akan
   * menggagalkan seluruh penyimpanan draf pada ketukan pertama.
   */
  return { activityId, step, payload: JSON.stringify(payload) ?? "null", updatedAt };
}
