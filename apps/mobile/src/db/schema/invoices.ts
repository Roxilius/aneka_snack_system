import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * Cache invoice outstanding (dari `/sync/pull`). Line items disimpan sebagai JSON string
 * (`items`) — dibaca via dao (parse). Cukup untuk daftar piutang/pembayaran offline.
 */
export const invoices = sqliteTable("invoices", {
  id: text("id").primaryKey(),
  docNo: text("doc_no").notNull(),
  /**
   * Trip pemilik invoice. NOT NULL di backend; nullable di sini hanya agar baris
   * cache lama (hasil pull sebelum kolom ini ada) tidak menggagalkan pembacaan —
   * alasan yang sama dengan `created_tz` di bawah.
   */
  tripId: text("trip_id"),
  outletId: text("outlet_id"),
  outletName: text("outlet_name"),
  totalAmount: integer("total_amount").notNull(),
  paidAmount: integer("paid_amount").notNull().default(0),
  outstandingAmount: integer("outstanding_amount").notNull().default(0),
  status: text("status").notNull(),
  issuedAt: text("issued_at"),
  /**
   * Zona (id IANA) tempat invoice dibuat — ikut di-cache karena `issued_at` UTC dan
   * layar offline harus menampilkannya pada jam yang sama dengan struk pelanggan.
   * NOT NULL di backend; nullable di sini semata agar baris cache lama (hasil pull
   * sebelum kolom ini ada) tidak menggagalkan pembacaan.
   */
  createdTz: text("created_tz"),
  dueDate: text("due_date"),
  items: text("items"), // JSON string LineItem[]
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type InvoiceRow = typeof invoices.$inferSelect;
export type InvoiceInsert = typeof invoices.$inferInsert;
