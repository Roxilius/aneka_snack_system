/**
 * Katalog permission `resource:action` — MIRROR seed backend
 * (db-migration/V003__seed_initial_auth_data.sql). Sumber gating menu/tombol UI di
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
   * `product:create/read/update` (V003), jadi price code yang menumpang keluarga produk
   * berarti gudang bisa menaikkan harga jual. Penetapan harga wewenang Owner
   * (PRD §10.5 FR-PRICE-01); V003 mengecualikannya dari aturan warehouse & sales.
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
   * di mobile, sedangkan `dashboard:view_owner` definitif owner-only. V003 memberikannya
   * ke OWNER + SALES_STAFF dan mengecualikan WAREHOUSE_STAFF.
   */
  ACTIVITY_READ: "activity:read",
  INVOICE_READ: "invoice:read",
  QUOTATION_CREATE: "quotation:create",
  BALANCE_STOCK_CREATE: "balance_stock:create",
  RECEIPT_CREATE: "receipt:create",
  /**
   * Membatalkan penerimaan uang yang salah dicatat — OWNER saja, sengaja terpisah dari
   * `receipt:create` yang dipegang sales. Pemisahannya meniru `refund:create` vs
   * `refund:approve`: yang mencatat dan yang membatalkan bukan orang yang sama.
   *
   * Alasannya bukan sekadar simetri: void TIDAK menggerakkan stok, jadi penyalahgunaannya
   * tak tertangkap opname van, dan rekonsiliasi setoran pun buta terhadapnya — setoran
   * yang seharusnya ikut turun sebesar receipt yang di-void.
   */
  RECEIPT_VOID: "receipt:void",
  REFUND_CREATE: "refund:create",
  REFUND_APPROVE: "refund:approve",
  WALK_IN_SALE_CREATE: "walk_in_sale:create",
  EXPENSE_CREATE: "expense:create",
  /**
   * Logistik lapangan (§6.2–§6.4) — resupply van di tengah rute. Tiga keluarga
   * TERPISAH dengan pembagian yang sama seperti `refund:create`/`refund:approve`:
   * yang MENGAJUKAN (sales) dan yang MEMENUHI (gudang) bukan izin yang sama.
   *
   * Sengaja BUKAN menumpang `stock:movement` seperti tertulis di API_CONTRACT §6.4 —
   * izin itu juga membuka `POST /stock/movements` manual, yaitu kemampuan mengarang
   * mutasi stok sesukanya. Sales cukup boleh menitipkan dan mengambil barangnya
   * sendiri (V003 §9.10).
   */
  TOPUP_CREATE: "topup:create",
  TOPUP_FULFILL: "topup:fulfill",
  TOPUP_READ: "topup:read",
  CARGO_CREATE: "cargo:create",
  CARGO_PICKUP: "cargo:pickup",
  CARGO_READ: "cargo:read",
  TITIP_CREATE: "titip:create",
  TITIP_PICKUP: "titip:pickup",
  TITIP_READ: "titip:read",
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

/**
 * Platform mana yang boleh dipakai tiap role untuk login — MIRROR
 * `RolePlatformPolicy.java` (snack-auth). Owner & gudang bekerja di web, sales di
 * mobile; kombinasi lain ditolak 403 `AUTH_PLATFORM_NOT_ALLOWED` saat login.
 *
 * Ada di `packages/constants` supaya route mock web dan mock mobile membaca satu
 * daftar yang sama. Dua salinan yang ditulis terpisah akan menyimpang persis
 * seperti daftar izin per role dulu menyimpang dari seed-nya.
 *
 * Ini BUKAN keamanan — penegakan sesungguhnya di backend, sama seperti gate menu
 * yang tetap mengandalkan otorisasi server. Gunanya di sini: mode mock menolak
 * dengan sebab yang sama, sehingga layar login bisa diuji tanpa backend.
 */
export const ROLE_PLATFORMS: Readonly<Record<RoleNameKey, readonly PlatformValue[]>> = {
  OWNER: ["WEB"],
  WAREHOUSE_STAFF: ["WEB"],
  SALES_STAFF: ["MOBILE"],
};

type RoleNameKey = keyof typeof ROLE_NAMES;
type PlatformValue = "WEB" | "MOBILE";

/**
 * Role di luar katalog ditolak (default deny) — role baru yang ditambahkan lewat
 * seed tanpa menyentuh berkas ini akan gagal login dan segera terlihat, alih-alih
 * diam-diam mendapat akses ke kedua platform.
 */
export function isPlatformAllowedForRole(roleName: string, platform: PlatformValue): boolean {
  const allowed = (ROLE_PLATFORMS as Record<string, readonly PlatformValue[] | undefined>)[roleName];
  return allowed?.includes(platform) ?? false;
}
