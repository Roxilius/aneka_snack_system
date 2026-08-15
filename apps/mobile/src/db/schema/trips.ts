import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * Cache trip.
 *
 * Awalnya hanya working-set `/sync/pull` (§15.1: id, routeId, outletsInRoute) — yang
 * dibutuhkan SEMUA mutasi lapangan offline, sebab activity/quotation/receipt/checkout
 * semuanya membawa `tripId` (§15.3). Diperluas 13 Agu 2026 ke bentuk §6.1 karena layar
 * Trip harus menyebut STATUS: biaya, ambil cargo, dan titip semuanya hanya sah pada trip
 * `IN_PROGRESS`, dan layar yang tak tahu statusnya akan menawarkan aksi yang pasti
 * ditolak server.
 *
 * `vanLocationId` ikut disimpan meski mobile TIDAK PERNAH mengirimnya — server yang
 * menentukan tujuan movement dari trip. Ia dipakai layar untuk membaca sisa muatan van
 * lewat `GET /stock/balances`.
 *
 * Kolom yang boleh null adalah yang memang null di backend (`plannedEndDate`,
 * `actualStartAt`, …) ATAU yang tak pernah ada di baris cache lama hasil pull sebelum
 * perluasan ini — pola yang sama dengan `invoices.created_tz`. Baris cache lama tidak
 * boleh menggagalkan pembacaan hanya karena skemanya bertambah.
 */
export const trips = sqliteTable("trips", {
  id: text("id").primaryKey(),
  routeId: text("route_id").notNull(),
  routeName: text("route_name"),
  outletsInRoute: text("outlets_in_route").notNull(), // JSON string UUID[]
  salesUserId: text("sales_user_id"),
  salesUserName: text("sales_user_name"),
  vanLocationId: text("van_location_id"),
  status: text("status"),
  plannedStartDate: text("planned_start_date"),
  plannedEndDate: text("planned_end_date"),
  actualStartAt: text("actual_start_at"),
  actualEndAt: text("actual_end_at"),
  notes: text("notes"),
  createdTz: text("created_tz"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type TripRow = typeof trips.$inferSelect;
export type TripInsert = typeof trips.$inferInsert;
