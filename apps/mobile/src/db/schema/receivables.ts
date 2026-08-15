import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/** Ringkasan piutang per outlet (dari `/sync/pull`). Agregat dikomputasi BE. */
export const receivables = sqliteTable("receivables", {
  outletId: text("outlet_id").primaryKey(),
  outletName: text("outlet_name"),
  outstandingInvoiceCount: integer("outstanding_invoice_count").notNull().default(0),
  outstandingAmount: integer("outstanding_amount").notNull().default(0),
  oldestDueDate: text("oldest_due_date"),
  status: text("status").notNull(),
});

// Tabel `customer_credit_balances` DIHAPUS 14 Agu 2026, bersama kolom `credit_balance`
// & `net_receivable` di atas. Saldo kredit outlet hanya bisa lahir dari approve refund
// ber-metode CREDIT, dan refund sudah dicabut seluruhnya (V011 §3.9) — sistem ini pun
// tak mengenal deposit. Cache yang menyimpan kolom tak berpenulis bukan cache kosong:
// ia mengurangkan angka dari piutang yang dipajang sales di lapangan.

export type ReceivableRow = typeof receivables.$inferSelect;
export type ReceivableInsert = typeof receivables.$inferInsert;
