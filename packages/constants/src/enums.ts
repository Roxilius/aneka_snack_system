/**
 * Nilai runtime enum (closed vocabulary) — MIRROR CHECK constraint DB
 * (db-migration/V001__initial_schema.sql). Union type-nya di `@anekasnack/types`.
 * Dipakai untuk iterasi (dropdown/select), validasi zod (contracts), & seed mock.
 */
import type {
  ActivityKind,
  ActivityServiceType,
  ActivityStatus,
  AuditAction,
  CargoStatus,
  ExpenseCategory,
  FocReason,
  InvoiceStatus,
  MovementRefType,
  MovementType,
  NotificationType,
  OpnameStatus,
  OutletStatus,
  PackageType,
  Platform,
  QuotationStatus,
  ReceiptStatus,
  ReceivableAgingBucket,
  ReceivableAgingStatus,
  ReportExportStatus,
  ReportFormat,
  ReportType,
  SettingCategory,
  SettingValueType,
  StockCondition,
  StockLocationType,
  TitipPlaceType,
  TitipStatus,
  TopupStatus,
  TrendDirection,
  TripStatus,
} from "@anekasnack/types";

export const OUTLET_STATUSES: readonly OutletStatus[] = ["ACTIVE", "INACTIVE"];
export const STOCK_LOCATION_TYPES: readonly StockLocationType[] = [
  "WAREHOUSE",
  "VAN",
  "CARGO_IN_TRANSIT",
  "CARGO_TITIP",
  "OUTLET",
];
export const STOCK_CONDITIONS: readonly StockCondition[] = ["GOOD", "OBBF", "SPOILED"];
export const MOVEMENT_TYPES: readonly MovementType[] = ["IN", "OUT", "ADJUSTMENT", "TRANSFER"];
export const MOVEMENT_REF_TYPES: readonly MovementRefType[] = [
  "PRODUCTION",
  "VAN_LOADING",
  "CARGO_SHIPMENT",
  "CARGO_PICKUP",
  "CARGO_TITIP",
  "QUOTATION",
  "RETURN",
  "OPNAME_ADJUSTMENT",
  "FOC",
  "SWAP",
  "MANUAL",
];
export const OPNAME_STATUSES: readonly OpnameStatus[] = ["DRAFT", "COMPLETED"];
export const TRIP_STATUSES: readonly TripStatus[] = ["PLANNED", "IN_PROGRESS", "CLOSED"];
export const PACKAGE_TYPES: readonly PackageType[] = ["KARDUS", "PLASTIK", "LOOSE"];
export const CARGO_STATUSES: readonly CargoStatus[] = ["IN_TRANSIT", "PICKED_UP", "CANCELED"];
export const ACTIVITY_STATUSES: readonly ActivityStatus[] = ["STARTED", "COMPLETED", "CANCELED"];
export const ACTIVITY_KINDS: readonly ActivityKind[] = ["OUTLET_VISIT", "WALK_IN"];
export const ACTIVITY_SERVICE_TYPES: readonly ActivityServiceType[] = ["NORMAL", "CLOSED"];
export const RECEIPT_STATUSES: readonly ReceiptStatus[] = ["ACTIVE", "VOID"];
export const QUOTATION_STATUSES: readonly QuotationStatus[] = ["PENDING", "SUCCESS"];
export const INVOICE_STATUSES: readonly InvoiceStatus[] = ["UNPAID", "PARTIAL", "PAID", "VOID"];
/**
 * Ember umur piutang (FR-AR-04) — saringan di URL layar `owner/receivables`, bukan nilai
 * kolom. Umurnya dihitung sejak `invoices.issued_at`, BUKAN sejak jatuh tempo, dan Σ
 * keempat ember selalu sama dengan `outstandingAmount` (invarian yang dijaga backend).
 */
export const RECEIVABLE_AGING_BUCKETS: readonly ReceivableAgingBucket[] = [
  "DAYS_0_30",
  "DAYS_31_60",
  "DAYS_61_90",
  "OVER_90",
];

/**
 * SENGAJA tanpa `PAID`, berbeda dari daftar piutang per-outlet (§13.1) yang justru wajib
 * memuatnya: daftar aging adalah daftar PEKERJAAN — outlet tanpa piutang tidak menjadi
 * baris, jadi `PAID` mustahil muncul. Dipakai juga oleh `z.enum(...)` di contracts supaya
 * saringan URL dan kontrak boundary tak bisa menyimpang satu sama lain.
 */
export const RECEIVABLE_AGING_STATUSES: readonly ReceivableAgingStatus[] = ["PENDING", "PARTIAL", "OVERDUE"];

export const FOC_REASONS: readonly FocReason[] = ["SAMPLE", "PROMO", "BONUS", "COMPLAINT_COMPENSATION", "OTHER"];
export const EXPENSE_CATEGORIES: readonly ExpenseCategory[] = [
  "FUEL",
  "FOOD",
  "TOLL",
  "PARKING",
  "LODGING",
  "CIGARETTE",
  "OTHER",
];
export const TITIP_STATUSES: readonly TitipStatus[] = ["OPEN", "PICKED_UP"];
/**
 * `titipPlace.type` (§6.4) — MIRROR `TitipPlaceKind.java` di `snack-stock-client`.
 *
 * Bukan mirror CHECK constraint seperti tetangganya: nilainya hidup di
 * `stock_locations.metadata` sebagai `{"kind":"..."}`, sebab ia keterangan TEMPAT dan
 * kolom tersendiri akan memaksa setiap tipe lokasi lain memilikinya kosong.
 */
export const TITIP_PLACE_TYPES: readonly TitipPlaceType[] = ["LOKET", "OUTLET", "OTHER"];
export const TOPUP_STATUSES: readonly TopupStatus[] = [
  "PENDING",
  "FULFILLED",
  "PARTIALLY_FULFILLED",
  "REJECTED",
];
export const NOTIFICATION_TYPES: readonly NotificationType[] = [
  "OUTLET_PENDING",
  "LOW_STOCK",
  "TRIP_SYNC_ERROR",
  "OVERDUE_RECEIVABLE",
  "TOPUP_PENDING",
  "GENERIC",
];
export const TREND_DIRECTIONS: readonly TrendDirection[] = ["UP", "DOWN", "FLAT"];
export const PLATFORMS: readonly Platform[] = ["WEB", "MOBILE"];
export const SETTING_VALUE_TYPES: readonly SettingValueType[] = [
  "STRING",
  "INTEGER",
  "BOOLEAN",
  "ENUM",
  "URL",
  "JSON",
];
/**
 * Urutan di sini BUKAN urutan tampilan — urutan grup ditetapkan server lewat
 * `GET /system-settings` supaya setiap klien memajangnya sama. Yang dipakai klien
 * hanya keanggotaannya (validasi boundary) dan pemetaan judul grup.
 */
export const SETTING_CATEGORIES: readonly SettingCategory[] = [
  "UMKM_INFO",
  "DEFAULT_VALUES",
  "OPERATIONAL",
  "GENERAL",
];

/**
 * Jenis laporan yang bisa diekspor (UC-O-26 §19) — MIRROR CHECK constraint
 * `reporting.report_exports.report_type`.
 *
 * Urutan di sini ADALAH urutan pilihan di layar: yang paling sering diminta lebih dulu.
 * Berbeda dari `SETTING_CATEGORIES` yang urutan tampilannya ditetapkan server, daftar ini
 * memang tak punya sisi server yang mengurutkannya — jenisnya tetap dan diketahui klien.
 */
export const REPORT_TYPES: readonly ReportType[] = [
  "SALES",
  "RECEIVABLE_AGING",
  "STOCK",
  "OPERATIONAL_ACTIVITY",
  "FOC",
  "SALES_PERFORMANCE",
  "TRIP_CLOSURE",
];

export const REPORT_FORMATS: readonly ReportFormat[] = ["XLSX", "PDF"];

export const REPORT_EXPORT_STATUSES: readonly ReportExportStatus[] = [
  "PENDING",
  "RUNNING",
  "SUCCEEDED",
  "FAILED",
];

export const AUDIT_ACTIONS: readonly AuditAction[] = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "APPROVE",
  "REJECT",
];

/**
 * Nilai `entityType` yang PUNYA penulis hari ini — dipakai untuk label & dropdown saringan,
 * BUKAN untuk memvalidasi respons.
 *
 * Isinya nama TABEL, bukan nama kelas, sebab itulah yang ditulis backend. Daftar ini boleh
 * tertinggal dari kenyataan: penulis baru bisa lahir kapan saja, dan layar yang menolak
 * nilai di luar daftar akan jatuh seluruhnya pada entitas keenam. Nilai tak dikenal
 * ditampilkan apa adanya.
 */
export const AUDIT_ENTITY_TYPES: readonly string[] = [
  "outlets",
  "price_codes",
  "products",
  "users",
  "receipts",
  "system_settings",
  // Nama tabel JOIN, bukan "roles": yang berubah memang barisnya di role_permissions,
  // sedangkan baris `roles` tak tersentuh sama sekali oleh PUT /roles/{id}/permissions.
  "role_permissions",
];
