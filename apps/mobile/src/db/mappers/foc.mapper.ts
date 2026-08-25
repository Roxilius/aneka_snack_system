import type { FocReason, FocTransaction, LineItem } from "@anekasnack/types";
import type { FocTransactionInsert, FocTransactionRow } from "../schema/foc";
import { parseJsonArray } from "./json";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk barang gratis / FOC (§10.A). SATU-SATUNYA titik
 * mapping untuk entity ini — lihat catatan di `catalog.mapper.ts`.
 *
 * File ini MURNI (hanya impor tipe, tak menyentuh `db/client` maupun driver).
 *
 * `synced` PARAMETER, seperti mapper dokumen lapangan lain: FOC yang lahir dari layar
 * Checkout belum ada di server, dan layar harus bisa mengatakannya.
 */

/** Zona jatuh-balik untuk baris cache yang tak membawa `createdTz` — lihat invoices.mapper. */
const DEFAULT_CREATED_TZ = "Asia/Jakarta";

export function focToDomain(row: FocTransactionRow): FocTransaction {
  const photoUrls = parseJsonArray<string>(row.photoUrls);
  return {
    id: row.id,
    docNo: row.docNo,
    activityId: row.activityId,
    outletId: row.outletId,
    /*
     * Nama outlet TIDAK ikut di-cache, dan itu bukan kolom yang terlupa: perangkat sudah
     * memegang katalog outletnya sendiri, dan nama yang disalin ke dalam dokumen akan
     * membeku pada ejaan lama begitu kantor memperbaikinya. Layar yang mencocokkannya lewat
     * `outletId`.
     */
    outletName: null,
    tripId: row.tripId ?? "",
    isWalkIn: row.isWalkIn,
    /*
     * Nama penerima walk-in tak punya kolom di sini: muatan sinkron memang tidak
     * membawanya, dan kolom yang selalu null menjanjikan sesuatu yang tak pernah bisa
     * dijawab tabel ini.
     */
    recipientName: null,
    // Kolom `text` polos di SQLite; vocabulary-nya dijaga backend + skema contracts.
    reason: row.reason as FocReason,
    totalValue: row.totalValue,
    notes: row.notes,
    items: parseJsonArray<LineItem>(row.items),
    /*
     * Foto disimpan sebagai URL polos, sedangkan tipe domain memintanya ber-`id`. Yang
     * dipakai layar hanya alamatnya; id-nya baru berguna bila ada endpoint yang menghapus
     * atau memberi keterangan per foto, dan tak satu pun dari keduanya ada. Alamatnya
     * dipakai sebagai id supaya kunci render tetap stabil antar-penyegaran.
     */
    photos: photoUrls.map((photoUrl) => ({ id: photoUrl, photoUrl })),
    givenAt: row.givenAt ?? "",
    /*
     * Siapa yang memberikan TIDAK ikut di-cache: satu-satunya pembaca cache ini adalah
     * perangkat sales yang memberikannya sendiri. Kolomnya wajib di tipe domain, jadi diisi
     * string kosong — bukan nama karangan, yang akan tercetak sebagai orang lain.
     */
    givenByUserId: "",
    givenByUserName: null,
    createdTz: row.createdTz ?? DEFAULT_CREATED_TZ,
  };
}

export function focListToDomain(rows: FocTransactionRow[]): FocTransaction[] {
  return rows.map(focToDomain);
}

export function focToRow(foc: FocTransaction, synced = true): FocTransactionInsert {
  return {
    id: foc.id,
    docNo: foc.docNo,
    activityId: foc.activityId ?? null,
    outletId: foc.outletId ?? null,
    tripId: foc.tripId || null,
    isWalkIn: foc.isWalkIn,
    reason: foc.reason,
    totalValue: foc.totalValue,
    notes: foc.notes ?? null,
    givenAt: foc.givenAt || null,
    createdTz: foc.createdTz,
    // Daftar kosong disimpan sebagai NULL — bentuk yang sudah dipakai kolom opsional lain.
    items: foc.items.length > 0 ? JSON.stringify(foc.items) : null,
    photoUrls:
      foc.photos.length > 0
        ? JSON.stringify(foc.photos.map((photo) => photo.photoUrl))
        : null,
    synced,
  };
}
