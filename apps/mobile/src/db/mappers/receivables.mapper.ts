import type { CustomerCreditBalance, Receivable } from "@anekasnack/types";
import type {
  CreditBalanceInsert,
  CreditBalanceRow,
  ReceivableInsert,
  ReceivableRow,
} from "../schema/receivables";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk Piutang & saldo kredit outlet.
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
    creditBalance: row.creditBalance,
    netReceivable: row.netReceivable,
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
    creditBalance: receivable.creditBalance,
    netReceivable: receivable.netReceivable,
    oldestDueDate: receivable.oldestDueDate ?? null,
    status: receivable.status,
  };
}

export function creditBalanceToDomain(row: CreditBalanceRow): CustomerCreditBalance {
  return {
    outletId: row.outletId,
    balance: row.balance,
    lastUpdatedAt: row.lastUpdatedAt ?? undefined,
  };
}

export function creditBalancesToDomain(rows: CreditBalanceRow[]): CustomerCreditBalance[] {
  return rows.map(creditBalanceToDomain);
}

export function creditBalanceToRow(balance: CustomerCreditBalance): CreditBalanceInsert {
  return {
    outletId: balance.outletId,
    balance: balance.balance,
    lastUpdatedAt: balance.lastUpdatedAt ?? null,
  };
}
