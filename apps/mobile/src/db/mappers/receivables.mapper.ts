import type { Receivable } from "@anekasnack/types";
import type { ReceivableInsert, ReceivableRow } from "../schema/receivables";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk Piutang outlet.
 * SATU-SATUNYA titik mapping untuk entity ini — lihat catatan di `catalog.mapper.ts`.
 *
 * Semua angka di sini adalah AGREGAT yang dikomputasi backend; mapper hanya menyalin,
 * tidak pernah menghitung ulang. File MURNI, bisa diuji di Node.
 */

export function receivableToDomain(row: ReceivableRow): Receivable {
  return {
    outletId: row.outletId,
    outletName: row.outletName ?? undefined,
    outstandingInvoiceCount: row.outstandingInvoiceCount,
    outstandingAmount: row.outstandingAmount,
    // Domain memang mengizinkan `null` di sini (beda dari field opsional lain):
    // "belum ada jatuh tempo" adalah informasi, bukan ketiadaan data.
    oldestDueDate: row.oldestDueDate ?? null,
    status: row.status as Receivable["status"],
  };
}

export function receivablesToDomain(rows: ReceivableRow[]): Receivable[] {
  return rows.map(receivableToDomain);
}

export function receivableToRow(receivable: Receivable): ReceivableInsert {
  return {
    outletId: receivable.outletId,
    outletName: receivable.outletName ?? null,
    outstandingInvoiceCount: receivable.outstandingInvoiceCount,
    outstandingAmount: receivable.outstandingAmount,
    oldestDueDate: receivable.oldestDueDate ?? null,
    status: receivable.status,
  };
}
