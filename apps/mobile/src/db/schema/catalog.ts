import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * Cache baca produk (di-seed dari @anekasnack/mock saat mock; di-upsert dari `/sync/pull`
 * saat online). Field device-local `synced` menandai baris sinkron. BASE ikut DTO backend.
 */
export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  sku: text("sku").notNull(),
  name: text("name").notNull(),
  categoryId: text("category_id").notNull(),
  categoryName: text("category_name"),
  basePrice: integer("base_price").notNull(),
  unit: text("unit").notNull(),
  lowStockThreshold: integer("low_stock_threshold").notNull().default(0),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type ProductRow = typeof products.$inferSelect;
export type ProductInsert = typeof products.$inferInsert;
