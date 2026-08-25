import type { Receipt, ReceiptAllocation, ReceiptStatus } from "@anekasnack/types";
import type { ReceiptInsert, ReceiptRow } from "../schema/receipts";
import { parseJsonArray } from "./json";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk kuitansi (§8.5). SATU-SATUNYA titik mapping untuk
 * entity ini — lihat catatan di `catalog.mapper.ts`.
 *
 * File ini MURNI (hanya impor tipe, tak menyentuh `db/client` maupun driver).
 *
 * `synced` PARAMETER, seperti mapper dokumen lapangan lain: kuitansi yang lahir dari layar
 * Pembayaran belum ada di server, dan layar harus bisa mengatakannya.
 */

/** Zona jatuh-balik untuk baris cache yang tak membawa `createdTz` — lihat invoices.mapper. */
const DEFAULT_CREATED_TZ = "Asia/Jakarta";

export function receiptToDomain(row: ReceiptRow): Receipt {
  return {
    id: row.id,
    docNo: row.docNo,
    activityId: row.activityId,
    outletId: row.outletId,
    tripId: row.tripId,
    /*
     * `isWalkIn` TIDAK punya kolomnya sendiri, dan itu bukan kolom yang terlupa: muatan
     * sinkron ini berlingkup kuitansi outlet, dan walk-in punya jalur dokumennya sendiri
     * (§10.1) yang belum dibangun. Menyimpan kolom yang selalu bernilai sama berarti
     * menjanjikan pembedaan yang tak pernah bisa dijawab tabel ini.
     */
    isWalkIn: false,
    totalAmount: row.totalAmount,
    cashAmount: row.cashAmount,
    transferAmount: row.transferAmount,
    transferRef: row.transferRef,
    notes: row.notes,
    receivedAt: row.receivedAt ?? "",
    /*
     * Siapa yang menerima uangnya TIDAK ikut di-cache: satu-satunya pembaca cache ini adalah
     * perangkat sales yang menerimanya sendiri. Kolomnya wajib di tipe domain, jadi diisi
     * string kosong — bukan nama karangan, yang akan tercetak di ringkasan sebagai orang lain.
     */
    receivedByUserId: "",
    // Kolom `text` polos di SQLite; vocabulary-nya dijaga backend + skema contracts.
    status: row.status as ReceiptStatus,
    allocations: parseJsonArray<ReceiptAllocation>(row.allocations),
    evidenceUrls: parseJsonArray<string>(row.evidenceUrls),
    createdTz: row.createdTz ?? DEFAULT_CREATED_TZ,
  };
}

export function receiptsToDomain(rows: ReceiptRow[]): Receipt[] {
  return rows.map(receiptToDomain);
}

export function receiptToRow(receipt: Receipt, synced = true): ReceiptInsert {
  return {
    id: receipt.id,
    docNo: receipt.docNo,
    activityId: receipt.activityId ?? null,
    outletId: receipt.outletId ?? null,
    tripId: receipt.tripId ?? null,
    totalAmount: receipt.totalAmount,
    cashAmount: receipt.cashAmount,
    transferAmount: receipt.transferAmount,
    transferRef: receipt.transferRef ?? null,
    notes: receipt.notes ?? null,
    receivedAt: receipt.receivedAt || null,
    createdTz: receipt.createdTz,
    status: receipt.status,
    // Daftar kosong disimpan sebagai NULL — bentuk yang sudah dipakai kolom opsional lain.
    allocations:
      receipt.allocations.length > 0 ? JSON.stringify(receipt.allocations) : null,
    evidenceUrls:
      receipt.evidenceUrls && receipt.evidenceUrls.length > 0
        ? JSON.stringify(receipt.evidenceUrls)
        : null,
    synced,
  };
}
