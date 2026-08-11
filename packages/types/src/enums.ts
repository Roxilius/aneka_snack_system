/**
 * Union-type enum domain Aneka — MIRROR closed CHECK constraint di DB_SCHEMA
 * (db-migration/V001__initial_schema.sql). Nilai runtime + array iterasi ada di
 * `@anekasnack/constants` (paket ini leaf, tak boleh punya runtime bisnis).
 */

/** outlets.status */
export type OutletStatus = "PENDING_APPROVAL" | "ACTIVE" | "INACTIVE";

/** stock_locations.type */
export type StockLocationType = "WAREHOUSE" | "VAN" | "CARGO_IN_TRANSIT" | "CARGO_TITIP" | "OUTLET";

/** Kondisi barang (stock_balances/movements/opname/return). */
export type StockCondition = "GOOD" | "OBBF" | "SPOILED";

/** stock_movements.movement_type */
export type MovementType = "IN" | "OUT" | "ADJUSTMENT" | "TRANSFER";

/** stock_movements.ref_type */
export type MovementRefType =
  | "PRODUCTION"
  | "VAN_LOADING"
  | "CARGO_SHIPMENT"
  | "CARGO_PICKUP"
  | "CARGO_TITIP"
  | "QUOTATION"
  | "RETURN"
  | "OPNAME_ADJUSTMENT"
  | "FOC"
  | "SWAP"
  | "MANUAL";

/** stock_opnames.status */
export type OpnameStatus = "DRAFT" | "COMPLETED";

/** trips.status */
export type TripStatus = "PLANNED" | "IN_PROGRESS" | "CLOSED";

/** Packing list — jenis kemasan (van loading / cargo / titip). PLASTIK = "tim". */
export type PackageType = "KARDUS" | "PLASTIK" | "LOOSE";

/** cargo_shipments.status */
export type CargoStatus = "IN_TRANSIT" | "PICKED_UP" | "CANCELED";

/** activities.status */
export type ActivityStatus = "STARTED" | "COMPLETED" | "CANCELED";

/**
 * activities.kind — satu activity bisa berupa kunjungan outlet ATAU penjualan walk-in.
 * `WALK_IN` selalu ber-`outletId` null (dipasangkan lewat CHECK di DDL) dan dibuat
 * implisit oleh `POST /walk-in-sales`, tanpa check-in.
 */
export type ActivityKind = "OUTLET_VISIT" | "WALK_IN";

/**
 * activities.service_type — HASIL kunjungan, dipilih saat check-in. Ortogonal terhadap
 * `ActivityKind`, dan selalu `NORMAL` bila `kind === "WALK_IN"`.
 *
 * Sengaja BUKAN nilai `ActivityStatus`: outlet tutup adalah hasil kunjungan yang sah dan
 * benar-benar terjadi, sedangkan `CANCELED` bermakna "catatan ini keliru, tiadakan".
 * `CLOSED` → activity langsung `COMPLETED` dan tak boleh punya transaksi apa pun.
 */
export type ActivityServiceType = "NORMAL" | "CLOSED";

/**
 * receipts.status — `VOID` bersifat LUNAK: barisnya tak pernah dihapus, sebab jejak
 * bahwa sebuah penerimaan uang pernah dicatat lalu dibatalkan justru yang harus
 * bertahan. Hanya perhitungan uang yang wajib mengabaikannya, bukan daftar & audit.
 */
export type ReceiptStatus = "ACTIVE" | "VOID";

/** quotations.status */
export type QuotationStatus = "PENDING" | "SUCCESS";

/** invoices.status */
export type InvoiceStatus = "UNPAID" | "PARTIAL" | "PAID" | "VOID";

/** foc_transactions.reason */
export type FocReason = "SAMPLE" | "PROMO" | "BONUS" | "COMPLAINT_COMPENSATION" | "OTHER";

/** refunds.refund_method */
export type RefundMethod = "CASH" | "CREDIT";

/** refunds.status */
export type RefundStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED";

/** trip_expenses.category */
export type ExpenseCategory = "FUEL" | "FOOD" | "TOLL" | "PARKING" | "LODGING" | "CIGARETTE" | "OTHER";

/** stock_titips.status */
export type TitipStatus = "OPEN" | "PICKED_UP";

/** titip place type (§6.4). */
export type TitipPlaceType = "LOKET" | "OUTLET" | "OTHER";

/** topup_requests.status */
export type TopupStatus = "PENDING" | "FULFILLED" | "PARTIALLY_FULFILLED" | "REJECTED";

/** bulk_imports.status */
export type BulkImportStatus = "DRAFT" | "CONFIRMED" | "FAILED" | "CANCELED";

/** notifications.type */
export type NotificationType =
  | "OUTLET_PENDING"
  | "REFUND_PENDING"
  | "LOW_STOCK"
  | "TRIP_SYNC_ERROR"
  | "OVERDUE_RECEIVABLE"
  | "TOPUP_PENDING"
  | "GENERIC";

/** Arah perubahan angka agregat vs periode sebelumnya (§14.1). */
export type TrendDirection = "UP" | "DOWN" | "FLAT";

/** Platform login (§5.2). */
export type Platform = "WEB" | "MOBILE";

/** Nama role ter-seed (bukan sumber gating — gating dari permissions). */
export type RoleName = "OWNER" | "WAREHOUSE_STAFF" | "SALES_STAFF";
