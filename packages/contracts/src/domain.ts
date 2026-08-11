/**
 * Skema boundary domain terpilih (request mutasi + response entity kunci).
 * Bukan cakupan penuh — pola yang dipakai fitur berikutnya mengikuti bentuk ini.
 */
import { z } from "zod";
import {
  ACTIVITY_KINDS,
  ACTIVITY_SERVICE_TYPES,
  ACTIVITY_STATUSES,
  INVOICE_STATUSES,
  MOVEMENT_REF_TYPES,
  MOVEMENT_TYPES,
  NOTIFICATION_TYPES,
  OUTLET_STATUSES,
  STOCK_CONDITIONS,
  STOCK_LOCATION_TYPES,
  TREND_DIRECTIONS,
} from "@anekasnack/constants";
import { positiveIntSchema, rupiahSchema, uuidSchema } from "./common";

// z.enum atas const array closed-enum → infer union literal (mis. OutletStatus), bukan string,
// agar cocok dengan tipe BASE saat di-upsert ke DAO.
const conditionSchema = z.enum(STOCK_CONDITIONS);
const outletStatusSchema = z.enum(OUTLET_STATUSES);
const invoiceStatusSchema = z.enum(INVOICE_STATUSES);
const isoDate = z.string();

/**
 * Zona pembuatan dokumen (id IANA), mis. "Asia/Makassar".
 *
 * Sengaja hanya `min(1)` dan BUKAN daftar zona: otoritasnya backend, yang menerima
 * persis isi `ZoneId.getAvailableZoneIds()`. Meniru daftar itu di sini melahirkan
 * sumber kebenaran kedua yang pasti menyimpang saat tzdb diperbarui — dan layar
 * akan menolak dokumen yang sebenarnya sah.
 */
const createdTzSchema = z.string().min(1);

// ── Category (§4.3) ──────────────────────────────────────────────────────────
export const categorySchema = z.object({
  id: uuidSchema,
  name: z.string(),
  /** Awalan kode SKU otomatis, mis. "KRP" → KRP-0019 (§4.3). */
  skuPrefix: z.string(),
  description: z.string().nullish(),
  // Dikirim `CategoryResponse`; opsional karena `/sync/pull` mobile tak membawanya.
  createdAt: z.string().optional(),
});

// ── Product ──────────────────────────────────────────────────────────────────
export const productSchema = z.object({
  id: uuidSchema,
  sku: z.string(),
  name: z.string(),
  categoryId: uuidSchema,
  categoryName: z.string().optional(),
  basePrice: rupiahSchema,
  unit: z.string(),
  lowStockThreshold: z.number().int().nonnegative(),
  isActive: z.boolean(),
  description: z.string().nullish(),
});

export const productCreateSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  categoryId: uuidSchema,
  basePrice: rupiahSchema,
  unit: z.string().min(1),
  lowStockThreshold: z.number().int().nonnegative().default(0),
  description: z.string().optional(),
});
export type ProductCreate = z.infer<typeof productCreateSchema>;

// ── Line item + Receipt (§8.5) ───────────────────────────────────────────────
export const lineItemInputSchema = z.object({
  productId: uuidSchema,
  qty: positiveIntSchema,
  unitPrice: rupiahSchema,
});

export const receiptCreateSchema = z
  .object({
    outletId: uuidSchema,
    tripId: uuidSchema.optional(),
    selectedInvoiceIds: z.array(uuidSchema).min(1),
    cashAmount: rupiahSchema.default(0),
    transferAmount: rupiahSchema.default(0),
    transferRef: z.string().optional(),
    notes: z.string().optional(),
    evidenceUrls: z.array(z.string().url()).optional(),
  })
  .refine((v) => v.cashAmount + v.transferAmount > 0, {
    message: "Total bayar harus > 0",
    path: ["cashAmount"],
  })
  .refine((v) => v.transferAmount === 0 || (!!v.transferRef && (v.evidenceUrls?.length ?? 0) >= 1), {
    message: "transferRef + minimal 1 bukti wajib bila ada transfer",
    path: ["transferRef"],
  });
export type ReceiptCreate = z.infer<typeof receiptCreateSchema>;

// ── Walk-in sale (§10.1) ─────────────────────────────────────────────────────
export const walkInSaleCreateSchema = z
  .object({
    tripId: uuidSchema,
    activityId: uuidSchema.nullish(),
    customerName: z.string().optional(),
    customerPhone: z.string().optional(),
    items: z.array(lineItemInputSchema).min(1),
    cashAmount: rupiahSchema.default(0),
    transferAmount: rupiahSchema.default(0),
    transferRef: z.string().optional(),
    evidenceUrls: z.array(z.string().url()).optional(),
  })
  .refine(
    (v) => {
      const total = v.items.reduce((a, it) => a + it.qty * it.unitPrice, 0);
      return v.cashAmount + v.transferAmount === total;
    },
    { message: "Walk-in wajib full payment", path: ["cashAmount"] },
  );
export type WalkInSaleCreate = z.infer<typeof walkInSaleCreateSchema>;

// ── Refund item (dipakai outbox) ─────────────────────────────────────────────
export const refundItemSchema = z.object({
  productId: uuidSchema,
  qty: positiveIntSchema,
  unitPrice: rupiahSchema,
  condition: conditionSchema,
});

// ── Koleksi read (dipakai validasi /sync/pull, §15.1) ────────────────────────
/** Data referensi baca-saja — lihat catatan pada `Province` (@anekasnack/types). */
export const provinceSchema = z.object({
  id: uuidSchema,
  code: z.string(),
  name: z.string(),
});

export const outletSchema = z.object({
  id: uuidSchema,
  // Nullable di DB — lihat catatan pada `Outlet` (@anekasnack/types).
  code: z.string().nullish(),
  name: z.string(),
  address: z.string(),
  city: z.string(),
  provinceId: uuidSchema,
  // Hasil join, seperti `categoryName` di productSchema — opsional, bukan nullish:
  // backend selalu mengirimnya (FK NOT NULL), tapi klien tak boleh patah bila absen.
  provinceName: z.string().optional(),
  // NULLISH, berbeda dari provinceName: FK-nya memang nullable (§4.6). Outlet tanpa
  // price code memakai harga dasar untuk seluruh produk — itu keadaan sah, bukan data hilang.
  priceCodeId: uuidSchema.nullish(),
  priceCodeName: z.string().nullish(),
  contactPerson: z.string().nullish(),
  contactPhone: z.string().nullish(),
  latitude: z.number().nullish(),
  longitude: z.number().nullish(),
  status: outletStatusSchema,
  createdAt: z.string().optional(),
  approvedAt: z.string().nullish(),
  approvalNotes: z.string().nullish(),
});

// ── Price code (§4.6) ────────────────────────────────────────────────────────
/**
 * Satu harga produk di dalam sebuah price code.
 *
 * Identitas price code IKUT dibawa meski di dalam `priceCodeSchema.items` ia mengulang
 * induknya: bentuk yang sama juga dipakai `GET /price-codes/items?productId=`, tempat
 * pertanyaannya terbalik ("produk ini muncul di code mana saja, berapa"). Satu bentuk
 * berarti satu skema boundary, bukan dua yang mirip dan bisa menyimpang diam-diam.
 */
export const priceCodeItemSchema = z.object({
  priceCodeId: uuidSchema,
  priceCodeCode: z.string(),
  priceCodeName: z.string(),
  productId: uuidSchema,
  productSku: z.string(),
  productName: z.string(),
  price: rupiahSchema,
});

export const priceCodeSchema = z.object({
  id: uuidSchema,
  code: z.string(),
  name: z.string(),
  description: z.string().nullish(),
  isActive: z.boolean(),
  // Agregat dari backend (conventions.md §1) — bukan `items.length`, yang hanya tahu
  // isi satu halaman dan tidak pernah tahu berapa outlet memakai code ini.
  itemCount: z.number().int().nonnegative(),
  outletCount: z.number().int().nonnegative(),
  createdAt: z.string().optional(),
  /**
   * Hanya terisi pada `GET /price-codes/{id}`; daftar sengaja tidak membawanya.
   *
   * `.nullish()`, BUKAN `.optional()`: backend mengirim field ini sebagai `null` pada
   * daftar (Jackson menyerialkan komponen record yang null, tidak menghilangkannya),
   * dan `.optional()` hanya menerima `undefined`. Perbedaan satu kata itu membuat
   * SELURUH halaman `/owner/pricing` gagal validasi kontrak — dan hanya terlihat di
   * mode backend nyata, karena mock kebetulan menghilangkan fieldnya.
   */
  items: z.array(priceCodeItemSchema).nullish(),
});

/** `GET /price-codes/items?productId=` membalas List polos, bukan PageResponse. */
export const priceCodeItemListSchema = z.array(priceCodeItemSchema);

export const lineItemSchema = z.object({
  productId: uuidSchema,
  // NULLISH: produk yang sudah dihapus tetap tampil sebagai baris invoice — yang
  // hilang cuma namanya, dan backend mengirimnya sebagai `null`.
  productName: z.string().nullish(),
  qty: z.number().int(),
  unitPrice: rupiahSchema,
  subtotal: rupiahSchema.optional(),
});

/**
 * Field opsional di sini NULLISH, bukan `optional()`: Jackson menyerialkan komponen
 * record yang null apa adanya, jadi `outletId` (walk-in), `outletName` (outlet
 * terhapus), dan `dueDate` (invoice tunai) benar-benar tiba sebagai `null`.
 * `.optional()` hanya menerima `undefined` — pelajaran dari `priceCodeSchema.items`.
 */
export const invoiceSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  /**
   * Lingkup baca satu-satunya bagi invoice WALK-IN, yang tak punya outlet. WAJIB —
   * `invoices.trip_id` NOT NULL, dan menjadikannya opsional akan mengizinkan payload
   * yang tak bisa dibaca kembali lewat filter mana pun.
   */
  tripId: uuidSchema,
  outletId: uuidSchema.nullish(),
  outletName: z.string().nullish(),
  totalAmount: rupiahSchema,
  paidAmount: rupiahSchema.optional(),
  outstandingAmount: rupiahSchema.optional(),
  status: invoiceStatusSchema,
  issuedAt: z.string().nullish(),
  dueDate: isoDate.nullish(),
  items: z.array(lineItemSchema).nullish(),
  createdTz: createdTzSchema,
});

// ── Kunjungan sales (§7) ─────────────────────────────────────────────────────
export const activityPhotoSchema = z.object({
  id: uuidSchema,
  photoUrl: z.string(),
  caption: z.string().nullish(),
  capturedAt: z.string().optional(),
});

/**
 * `outletName`, `salesUserName`, dan `photos` NULLISH — bukan `optional()`.
 * Ketiganya dirakit service dari `-Client`/repository, dan Jackson menyerialkan
 * komponen record yang null apa adanya. `.optional()` hanya menerima `undefined`,
 * dan perbedaan satu kata itu sudah pernah menjatuhkan seluruh halaman di mode
 * backend nyata sementara mock lolos (lihat catatan `priceCodeSchema.items`).
 */
export const activitySchema = z.object({
  id: uuidSchema,
  tripId: uuidSchema,
  kind: z.enum(ACTIVITY_KINDS),
  /**
   * Hasil kunjungan. `CLOSED` = sales mendatangi outlet tapi tertutup — kunjungan yang
   * SAH, karena itu ia berpasangan dengan status `COMPLETED`, bukan `CANCELED`.
   */
  serviceType: z.enum(ACTIVITY_SERVICE_TYPES),
  /** Null bila `kind === "WALK_IN"` — pembeli perorangan tak punya outlet. */
  outletId: uuidSchema.nullish(),
  outletName: z.string().nullish(),
  salesUserId: uuidSchema,
  salesUserName: z.string().nullish(),
  status: z.enum(ACTIVITY_STATUSES),
  checkInAt: z.string(),
  checkInLat: z.number().nullish(),
  checkInLng: z.number().nullish(),
  completedAt: z.string().nullish(),
  canceledAt: z.string().nullish(),
  cancelReason: z.string().nullish(),
  notes: z.string().nullish(),
  photos: z.array(activityPhotoSchema).nullish(),
  createdTz: createdTzSchema,
});

// ── Rute (§4.7) ──────────────────────────────────────────────────────────────
export const routeOutletSchema = z.object({
  outletId: uuidSchema,
  outletName: z.string().nullish(),
  sequenceOrder: z.number().int().positive(),
});

export const routeSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  description: z.string().nullish(),
  // Agregat dari backend (conventions.md §1) — WAJIB, bukan opsional. `outlets.length`
  // hanya tahu isi satu halaman, dan jumlah trip bahkan tidak ada di payload ini sama
  // sekali: ia milik modul trip dan dirakit lewat TripClient.
  outletCount: z.number().int().nonnegative(),
  tripCount: z.number().int().nonnegative(),
  outlets: z.array(routeOutletSchema),
});

/**
 * Ringkasan penjualan N hari (§8). `days` WAJIB: angka tanpa periode yang jelas
 * tidak bisa dibaca, dan membuatnya opsional membuka pintu bagi layar untuk
 * mengarang periodenya sendiri.
 */
export const salesSummarySchema = z.object({
  totalAmount: rupiahSchema,
  invoiceCount: z.number().int().nonnegative(),
  days: z.number().int().positive(),
});

export const receivableSchema = z.object({
  outletId: uuidSchema,
  outletName: z.string().optional(),
  outstandingInvoiceCount: z.number().int(),
  outstandingAmount: rupiahSchema,
  creditBalance: rupiahSchema,
  netReceivable: rupiahSchema,
  oldestDueDate: isoDate.nullish(),
  // `PAID` IKUT — outlet lunas maupun yang belum pernah bertransaksi membalas status
  // itu. Tanpanya, setiap outlet sehat gagal validasi kontrak.
  status: z.enum(["PENDING", "PARTIAL", "OVERDUE", "PAID"]),
});

export const customerCreditBalanceSchema = z.object({
  outletId: uuidSchema,
  balance: rupiahSchema,
  lastUpdatedAt: z.string().optional(),
});

// ── Dashboard owner (§14.1) ──────────────────────────────────────────────────
export const topProductSchema = z.object({
  productId: uuidSchema,
  productName: z.string(),
  totalQty: z.number().int(),
  totalRevenue: rupiahSchema,
});

export const salesTrendPointSchema = z.object({
  date: isoDate,
  amount: rupiahSchema,
});

export const lowStockItemSchema = z.object({
  productId: uuidSchema,
  name: z.string(),
  qty: z.number().int(),
  threshold: z.number().int(),
});

export const recentOrderSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  outletName: z.string(),
  totalAmount: rupiahSchema,
  issuedAt: z.string(),
  createdTz: createdTzSchema,
});

/**
 * Pembanding periode. `deltaAmount` SENGAJA `z.number().int()` dan bukan
 * `rupiahSchema`: rupiahSchema menolak nilai negatif, sedangkan penjualan yang
 * turun adalah kondisi normal — memakainya akan membuat dashboard gagal validasi
 * persis di bulan yang paling perlu dilihat.
 */
export const salesComparisonSchema = z.object({
  previousTotalSales: rupiahSchema,
  deltaAmount: z.number().int(),
  deltaPercent: z.number(),
  direction: z.enum(TREND_DIRECTIONS),
});

export const ownerDashboardSchema = z.object({
  totalSales: rupiahSchema,
  salesComparison: salesComparisonSchema.nullish(),
  totalReceivables: rupiahSchema,
  totalCashOnHand: rupiahSchema,
  activeTrips: z.number().int().nonnegative(),
  topProducts: z.array(topProductSchema),
  salesTrend: z.array(salesTrendPointSchema),
  lowStockCount: z.number().int().nonnegative(),
  lowStockItems: z.array(lowStockItemSchema),
  recentOrders: z.array(recentOrderSchema),
});

// ── Stock & Produksi (§9, §11) ───────────────────────────────────────────────
export const stockBalanceSchema = z.object({
  productId: uuidSchema,
  productName: z.string().optional(),
  locationId: uuidSchema,
  locationName: z.string().optional(),
  locationType: z.enum(STOCK_LOCATION_TYPES).optional(),
  condition: conditionSchema,
  // Saldo bisa MINUS saat opname menemukan selisih kurang — jangan pakai nonnegative()
  // di sini, atau layar stok gagal validasi persis di kasus yang paling perlu dilihat.
  qty: z.number().int(),
  lastMovementAt: z.string().optional(),
});

export const stockMovementSchema = z.object({
  id: uuidSchema,
  // Null untuk movement manual yang memang tanpa dokumen penyebab.
  docNo: z.string().nullish(),
  productId: uuidSchema,
  fromLocationId: uuidSchema.nullish(),
  toLocationId: uuidSchema.nullish(),
  qty: z.number().int(),
  condition: conditionSchema,
  movementType: z.enum(MOVEMENT_TYPES),
  refType: z.enum(MOVEMENT_REF_TYPES),
  refId: uuidSchema.nullish(),
  notes: z.string().nullish(),
  createdAt: z.string(),
  createdTz: createdTzSchema,
});

export const productionBatchSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  productId: uuidSchema,
  qty: z.number().int(),
  batchCode: z.string().optional(),
  productionDate: isoDate.optional(),
  expiryDate: isoDate.nullish(),
  createdAt: z.string().optional(),
  createdTz: createdTzSchema,
});

// ── Forecast produk (§14.4) ──────────────────────────────────────────────────
export const productForecastSchema = z.object({
  productId: uuidSchema,
  productName: z.string(),
  movingAverage30: z.number(),
  currentStock: z.number().int(),
  estimatedDaysCover: z.number(),
  reorderSuggestion: z
    .object({ qty: positiveIntSchema, urgency: z.enum(["LOW", "MEDIUM", "HIGH"]) })
    .nullish(),
});

/** `GET /forecast/products` juga membalas List polos (§14.4). */
export const productForecastListSchema = z.array(productForecastSchema);

/**
 * Ringkasan saldo satu produk (§5.3 summary). Ada supaya layar tidak menjumlahkan
 * sendiri baris /stock/balances — penjumlahan di klien mudah menyimpang begitu satu
 * layar lupa mengecualikan SPOILED, dan conventions.md §1 memang menuntut angka
 * agregat datang dari backend.
 */
export const stockSummarySchema = z.object({
  productId: uuidSchema,
  sellableQty: z.number().int(),
  spoiledQty: z.number().int(),
  locationCount: z.number().int().nonnegative(),
});

// ── Notifikasi (lonceng back-office) ─────────────────────────────────────────
export const notificationSchema = z.object({
  id: uuidSchema,
  type: z.enum(NOTIFICATION_TYPES),
  title: z.string(),
  body: z.string().nullish(),
  isRead: z.boolean(),
  createdAt: z.string(),
});

export const notificationFeedSchema = z.object({
  unreadCount: z.number().int().nonnegative(),
  items: z.array(notificationSchema),
});
