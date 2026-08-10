/**
 * Katalog permission `resource:action` — MIRROR seed backend
 * (db-migration/V002__seed_initial_data.sql). Sumber gating menu/tombol UI di
 * kedua app (dari `user.role.permissions` hasil `/auth/me`). FE-only: tak ada
 * nilai bisnis server di sini, hanya string vocabulary.
 */

export const PERMISSIONS = {
  // Master data
  OUTLET_CREATE: "outlet:create",
  OUTLET_READ: "outlet:read",
  OUTLET_UPDATE: "outlet:update",
  OUTLET_APPROVE: "outlet:approve",
  OUTLET_DELETE: "outlet:delete",
  ROUTE_CREATE: "route:create",
  ROUTE_READ: "route:read",
  ROUTE_UPDATE: "route:update",
  ROUTE_DELETE: "route:delete",
  PRODUCT_CREATE: "product:create",
  PRODUCT_READ: "product:read",
  PRODUCT_UPDATE: "product:update",
  PRODUCT_DELETE: "product:delete",
  /**
   * Keluarga TERSENDIRI, sengaja bukan bagian `product:*` — WAREHOUSE_STAFF memegang
   * `product:create/read/update` (V002), jadi price code yang menumpang keluarga produk
   * berarti gudang bisa menaikkan harga jual. Penetapan harga wewenang Owner
   * (PRD §10.5 FR-PRICE-01); V002 mengecualikannya dari aturan warehouse & sales.
   */
  PRICE_CODE_CREATE: "price_code:create",
  PRICE_CODE_READ: "price_code:read",
  PRICE_CODE_UPDATE: "price_code:update",
  PRICE_CODE_DELETE: "price_code:delete",
  USER_MANAGE: "user:manage",
  // Stock & production
  STOCK_MOVEMENT: "stock:movement",
  STOCK_OPNAME: "stock:opname",
  STOCK_VIEW: "stock:view",
  // Trip & field sales
  TRIP_CREATE: "trip:create",
  TRIP_CLOSE: "trip:close",
  ACTIVITY_CREATE: "activity:create",
  ACTIVITY_CANCEL: "activity:cancel",
  /**
   * Sisi BACA modul penjualan (§7, §8, §13) — keluarga TERSENDIRI, sengaja bukan
   * `dashboard:view_owner`: sales lapangan perlu membaca invoice & kunjungannya sendiri
   * di mobile, sedangkan `dashboard:view_owner` definitif owner-only. V002 memberikannya
   * ke OWNER + SALES_STAFF dan mengecualikan WAREHOUSE_STAFF.
   */
  ACTIVITY_READ: "activity:read",
  INVOICE_READ: "invoice:read",
  QUOTATION_CREATE: "quotation:create",
  BALANCE_STOCK_CREATE: "balance_stock:create",
  RECEIPT_CREATE: "receipt:create",
  REFUND_CREATE: "refund:create",
  REFUND_APPROVE: "refund:approve",
  WALK_IN_SALE_CREATE: "walk_in_sale:create",
  EXPENSE_CREATE: "expense:create",
  // Dashboards & analytics
  DASHBOARD_VIEW_OWNER: "dashboard:view_owner",
  DASHBOARD_VIEW_WAREHOUSE: "dashboard:view_warehouse",
  DASHBOARD_VIEW_SALES: "dashboard:view_sales",
  FORECAST_VIEW: "forecast:view",
  PERFORMANCE_VIEW: "performance:view",
  // Owner tools
  AUDIT_LOG_VIEW: "audit_log:view",
  SETTINGS_READ: "settings:read",
  SETTINGS_MANAGE: "settings:manage",
  NOTIFICATION_READ: "notification:read",
  NOTIFICATION_MANAGE: "notification:manage",
  REPORT_EXPORT: "report:export",
  IMPORT_MANAGE: "import:manage",
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;
export type PermissionString = (typeof PERMISSIONS)[PermissionKey];

export const ALL_PERMISSIONS: PermissionString[] = Object.values(PERMISSIONS);

export const ROLE_NAMES = {
  OWNER: "OWNER",
  WAREHOUSE_STAFF: "WAREHOUSE_STAFF",
  SALES_STAFF: "SALES_STAFF",
} as const;
