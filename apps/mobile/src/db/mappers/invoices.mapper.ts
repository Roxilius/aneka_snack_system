import type { Invoice, InvoiceStatus, LineItem } from "@anekasnack/types";
import type { InvoiceInsert, InvoiceRow } from "../schema/invoices";
import { parseJsonArray } from "./json";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk Invoice.
 * SATU-SATUNYA titik mapping untuk entity ini — lihat catatan di `catalog.mapper.ts`.
 *
 * `items` disimpan sebagai JSON string (SQLite tak punya tipe array) dan dibaca
 * defensif lewat `parseJsonArray`. File ini MURNI sehingga bisa diuji di Node.
 */

/**
 * Zona jatuh-balik untuk baris cache yang di-pull SEBELUM `created_tz` ada.
 *
 * Ditulis di sini, bukan mengimpor `DISPLAY_TIME_ZONE` dari `@anekasnack/format`:
 * lapisan `db` tidak boleh bergantung pada lapisan tampilan, dan nilai ini bukan
 * "zona tampilan" melainkan tebakan tentang data lama — kebetulan sama, tapi kalau
 * salah satunya berubah, yang lain tidak boleh ikut berubah diam-diam.
 */
const DEFAULT_CREATED_TZ = "Asia/Jakarta";

export function invoiceToDomain(row: InvoiceRow): Invoice {
  return {
    id: row.id,
    docNo: row.docNo,
    // Baris cache lama tak punya tripId. "" dipilih ketimbang undefined supaya tipe
    // domainnya tetap utuh dan pemanggil tidak perlu menangani dua bentuk; nilai
    // kosong terbaca jelas sebagai "tak diketahui" saat dipakai memfilter.
    tripId: row.tripId ?? "",
    outletId: row.outletId ?? undefined,
    outletName: row.outletName ?? undefined,
    totalAmount: row.totalAmount,
    paidAmount: row.paidAmount,
    outstandingAmount: row.outstandingAmount,
    status: row.status as InvoiceStatus,
    issuedAt: row.issuedAt ?? undefined,
    // Baris cache lama (di-pull sebelum kolomnya ada) jatuh ke WIB — sama dengan
    // perilaku sebelum T-12, jadi tidak ada yang berubah untuk data lama.
    createdTz: row.createdTz ?? DEFAULT_CREATED_TZ,
    dueDate: row.dueDate ?? undefined,
    items: parseJsonArray<LineItem>(row.items),
  };
}

export function invoicesToDomain(rows: InvoiceRow[]): Invoice[] {
  return rows.map(invoiceToDomain);
}

/**
 * Domain → row. `paidAmount`/`outstandingAmount` adalah agregat yang dikomputasi BE;
 * bila absen, `outstanding` jatuh ke total penuh — TIDAK dihitung ulang di klien
 * (uang selalu dari BE, kecuali matematika via `@anekasnack/calc`).
 */
export function invoiceToRow(invoice: Invoice): InvoiceInsert {
  return {
    id: invoice.id,
    docNo: invoice.docNo,
    tripId: invoice.tripId,
    outletId: invoice.outletId ?? null,
    outletName: invoice.outletName ?? null,
    totalAmount: invoice.totalAmount,
    paidAmount: invoice.paidAmount ?? 0,
    outstandingAmount: invoice.outstandingAmount ?? invoice.totalAmount,
    status: invoice.status,
    issuedAt: invoice.issuedAt ?? null,
    createdTz: invoice.createdTz,
    dueDate: invoice.dueDate ?? null,
    items: invoice.items ? JSON.stringify(invoice.items) : null,
    synced: true,
  };
}
