import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * Cache trip. Fondasi mengisi TRIP AKTIF dari working-set `/sync/pull` (§15.1: id, routeId,
 * outletsInRoute) — dibutuhkan SEMUA mutasi lapangan offline (activity/quotation/receipt/
 * checkout butuh `tripId`, §15.3) + menampilkan outlet di route. `outletsInRoute` = JSON
 * UUID[]. Fitur Trip (§6.1) nanti memperluas tabel ini (status, tanggal, sales, dll).
 */
export const trips = sqliteTable("trips", {
  id: text("id").primaryKey(),
  routeId: text("route_id").notNull(),
  outletsInRoute: text("outlets_in_route").notNull(), // JSON string UUID[]
  status: text("status"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type TripRow = typeof trips.$inferSelect;
export type TripInsert = typeof trips.$inferInsert;
