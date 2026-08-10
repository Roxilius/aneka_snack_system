import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/** Ringkasan piutang per outlet (dari `/sync/pull`). Agregat dikomputasi BE. */
export const receivables = sqliteTable("receivables", {
  outletId: text("outlet_id").primaryKey(),
  outletName: text("outlet_name"),
  outstandingInvoiceCount: integer("outstanding_invoice_count").notNull().default(0),
  outstandingAmount: integer("outstanding_amount").notNull().default(0),
  creditBalance: integer("credit_balance").notNull().default(0),
  netReceivable: integer("net_receivable").notNull().default(0),
  oldestDueDate: text("oldest_due_date"),
  status: text("status").notNull(),
});

/** Saldo kredit outlet (dari `/sync/pull`). */
export const customerCreditBalances = sqliteTable("customer_credit_balances", {
  outletId: text("outlet_id").primaryKey(),
  balance: integer("balance").notNull().default(0),
  lastUpdatedAt: text("last_updated_at"),
});

export type ReceivableRow = typeof receivables.$inferSelect;
export type ReceivableInsert = typeof receivables.$inferInsert;
export type CreditBalanceRow = typeof customerCreditBalances.$inferSelect;
export type CreditBalanceInsert = typeof customerCreditBalances.$inferInsert;
