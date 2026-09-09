import type { LineItem, Quotation, QuotationStatus } from "@anekasnack/types";
import type { QuotationInsert, QuotationRow } from "../schema/quotations";
import { parseJsonArray } from "./json";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk stock in slip (§8.1). SATU-SATUNYA titik mapping
 * untuk entity ini — lihat catatan di `catalog.mapper.ts`.
 *
 * File ini MURNI (hanya impor tipe, tak menyentuh `db/client` maupun driver).
 *
 * `synced` adalah PARAMETER, seperti mapper dokumen lapangan: slip yang lahir dari layar
 * Stock in slip belum ada di server, dan layar harus bisa mengatakannya.
 */

/** Zona jatuh-balik untuk baris cache yang tak membawa `createdTz` — lihat invoices.mapper. */
const DEFAULT_CREATED_TZ = "Asia/Jakarta";

export function quotationToDomain(row: QuotationRow): Quotation {
  return {
    id: row.id,
    docNo: row.docNo,
    activityId: row.activityId,
    outletId: row.outletId,
    tripId: row.tripId,
    // Kolom `text` polos di SQLite; vocabulary-nya dijaga backend + skema contracts.
    status: row.status as QuotationStatus,
    isReturned: row.isReturned,
    subtotal: row.subtotal,
    notes: row.notes,
    /*
     * Hanya ID-nya yang disimpan slip — bukan ringkasan tagihan.
     *
     * Nomor, nilai, dan status tagihan hidup di `invoices` dan BERUBAH (dibayar, dibatalkan);
     * menyalinnya ke sini berarti dua tempat menyimpan angka yang sama, dan yang di slip akan
     * basi diam-diam. Pemanggil yang butuh angkanya membaca `invoicesDao` memakai id ini.
     */
    invoiceId: row.invoiceId,
    createdAt: row.createdAt ?? undefined,
    // Kolom NULL → daftar KOSONG, bukan null: pemakainya hanya pernah bertanya "berapa
    // barisnya", dan dua bentuk ketiadaan yang harus diperiksa dua kali melahirkan cabang
    // yang terlupa di satu tempat.
    items: parseJsonArray<LineItem>(row.items),
    photoUrls: parseJsonArray<string>(row.photoUrls),
    createdTz: row.createdTz ?? DEFAULT_CREATED_TZ,
  };
}

export function quotationsToDomain(rows: QuotationRow[]): Quotation[] {
  return rows.map(quotationToDomain);
}

export function quotationToRow(quotation: Quotation, synced = true): QuotationInsert {
  return {
    id: quotation.id,
    docNo: quotation.docNo,
    activityId: quotation.activityId ?? null,
    outletId: quotation.outletId ?? null,
    tripId: quotation.tripId ?? null,
    /*
     * `invoiceId` DULU, `invoice.id` sebagai cadangan: muatan sync membawa yang pertama,
     * sedangkan respons `POST /quotations` membawa ringkasan tagihannya. Keduanya menunjuk
     * dokumen yang sama, dan membaca hanya salah satunya berarti tautannya hilang pada
     * separuh jalur yang mengisi tabel ini.
     */
    invoiceId: quotation.invoiceId ?? quotation.invoice?.id ?? null,
    status: quotation.status,
    isReturned: quotation.isReturned ?? false,
    subtotal: quotation.subtotal,
    notes: quotation.notes ?? null,
    createdAt: quotation.createdAt ?? null,
    // Daftar kosong disimpan sebagai NULL — bentuk yang sudah dipakai kolom opsional lain.
    items:
      quotation.items && quotation.items.length > 0 ? JSON.stringify(quotation.items) : null,
    photoUrls:
      quotation.photoUrls && quotation.photoUrls.length > 0
        ? JSON.stringify(quotation.photoUrls)
        : null,
    createdTz: quotation.createdTz,
    synced,
  };
}

/** Id slip yang belum sampai ke server, dari kumpulan baris yang sama. */
export function pendingQuotationIds(rows: QuotationRow[]): string[] {
  return rows.filter((row) => !row.synced).map((row) => row.id);
}
