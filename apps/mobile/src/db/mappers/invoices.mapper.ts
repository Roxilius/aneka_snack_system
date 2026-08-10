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

export function invoiceToDomain(row: InvoiceRow): Invoice {
  return {
    id: row.id,
    docNo: row.docNo,
    outletId: row.outletId ?? undefined,
    outletName: row.outletName ?? undefined,
    totalAmount: row.totalAmount,
    paidAmount: row.paidAmount,
    outstandingAmount: row.outstandingAmount,
    status: row.status as InvoiceStatus,
    issuedAt: row.issuedAt ?? undefined,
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
    outletId: invoice.outletId ?? null,
    outletName: invoice.outletName ?? null,
    totalAmount: invoice.totalAmount,
    paidAmount: invoice.paidAmount ?? 0,
    outstandingAmount: invoice.outstandingAmount ?? invoice.totalAmount,
    status: invoice.status,
    issuedAt: invoice.issuedAt ?? null,
    dueDate: invoice.dueDate ?? null,
    items: invoice.items ? JSON.stringify(invoice.items) : null,
    synced: true,
  };
}
