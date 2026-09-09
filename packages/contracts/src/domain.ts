/**
 * Skema boundary domain terpilih (request mutasi + response entity kunci).
 * Bukan cakupan penuh — pola yang dipakai fitur berikutnya mengikuti bentuk ini.
 */
import { z } from "zod";
import {
  ACTIVITY_KINDS,
  ACTIVITY_SERVICE_TYPES,
  ACTIVITY_STATUSES,
  AUDIT_ACTIONS,
  CARGO_STATUSES,
  EXPENSE_CATEGORIES,
  FOC_REASONS,
  INVOICE_STATUSES,
  MOVEMENT_REF_TYPES,
  MOVEMENT_TYPES,
  NOTIFICATION_TYPES,
  OPNAME_STATUSES,
  OUTLET_STATUSES,
  PACKAGE_TYPES,
  QUOTATION_STATUSES,
  RECEIPT_STATUSES,
  RECEIVABLE_AGING_STATUSES,
  REPORT_EXPORT_STATUSES,
  REPORT_FORMATS,
  REPORT_TYPES,
  SETTING_CATEGORIES,
  SETTING_VALUE_TYPES,
  STOCK_CONDITIONS,
  STOCK_LOCATION_TYPES,
  TITIP_PLACE_TYPES,
  TITIP_STATUSES,
  TOPUP_STATUSES,
  TREND_DIRECTIONS,
  TRIP_STATUSES,
} from "@anekasnack/constants";
import { pageResponseSchema, positiveIntSchema, rupiahSchema, uuidSchema } from "./common";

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

/**
 * `POST /receipts/office` (§8.5a, 15 Agu 2026) — outlet membayar LANGSUNG ke rekening
 * owner, lalu owner mencatatnya di kantor. Mirror `CreateOfficeReceiptRequest.java`.
 *
 * **Skema BERDIRI SENDIRI, bukan `receiptCreateSchema` yang dilonggarkan** — dan alasannya
 * bukan kerapian, melainkan bahwa keduanya menjaga hal yang berlawanan:
 *
 * - **Jalur sales (§8.5)** lahir dari TRIP dan WAJIB berbukti: uang berpindah tangan di
 *   lapangan lalu ikut rekonsiliasi setoran, jadi transfer di sana menuntut `transferRef`
 *   DAN minimal satu `evidenceUrls`. Melonggarkan aturan itu supaya jalur kantor muat
 *   berarti jalur sales — yang layarnya belum dibangun — lahir tanpa penjaganya, dan tak
 *   ada yang akan menyadarinya sampai ada setoran yang tak bisa dicocokkan.
 * - **Jalur kantor** tak punya trip dan sengaja TANPA bukti unggahan: backend belum punya
 *   penyimpanan berkas sama sekali (TECH_DEBT T-13), jadi meminta unggahan di sini berarti
 *   menjanjikan sesuatu yang pasti hilang. `transferRef` adalah SATU-SATUNYA jejak yang
 *   bisa dijanjikan hari ini, dan ia justru jejak yang bisa dicocokkan ke mutasi rekening.
 *
 * **`tripId` sengaja TIDAK ADA di sini — bukan opsional.** Kalau kedua jalur berbagi satu
 * skema ber-`tripId` opsional, permintaan sales yang KEHILANGAN `tripId` (bug klien, entri
 * outbox yang rusak) tidak akan ditolak: ia diam-diam berubah jadi kuitansi kantor, dan
 * uangnya hilang dari rekonsiliasi setoran trip yang seharusnya memuatnya.
 *
 * `isWalkIn` juga absen: walk-in selalu terjadi di dalam trip, jadi ia mustahil lahir dari
 * jalur ini. Batas atas nominal (≤ Σ sisa tagihan invoice terpilih) TIDAK dijaga di sini —
 * ia baru diketahui setelah invoice-nya dibaca, jadi itu wewenang service.
 */
export const officeReceiptCreateSchema = z
  .object({
    outletId: uuidSchema,
    selectedInvoiceIds: z.array(uuidSchema).min(1),
    cashAmount: rupiahSchema.default(0),
    transferAmount: rupiahSchema.default(0),
    transferRef: z.string().optional(),
    notes: z.string().optional(),
    /**
     * Zona (id IANA) tempat pencatatan dilakukan — diisi KLIEN dari perangkatnya, bukan
     * dibaca server: server berjalan UTC, jadi membacanya di sana membuat setiap kuitansi
     * mengaku dibuat di UTC.
     */
    createdTz: createdTzSchema,
  })
  .superRefine((v, ctx) => {
    if (v.cashAmount + v.transferAmount <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Total bayar harus > 0",
        path: ["cashAmount"],
      });
    }
    // Sengaja `trim()`: kolom terisi spasi lolos `!!v.transferRef` tapi tak merujuk apa pun,
    // dan itu persis bentuk yang lahir dari isian form yang tersentuh lalu dikosongkan lagi.
    if (v.transferAmount > 0 && !v.transferRef?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "transferRef wajib bila ada transfer",
        path: ["transferRef"],
      });
    }
  });
export type OfficeReceiptCreate = z.infer<typeof officeReceiptCreateSchema>;

/*
 * ── Walk-in sale (§10.1) — `walkInSaleCreateSchema` DIHAPUS 26 Agu 2026 ──────
 *
 * Endpoint yang dilayaninya dicabut dari kontrak: penjualan walk-in bukan lagi transaksi
 * satu-tembak melainkan KUNJUNGAN ber-`kind = WALK_IN` yang memakai rantai dokumen yang sama
 * dengan kunjungan outlet — `checkInPayloadSchema` → `createQuotationPayloadSchema` →
 * `createReceiptPayloadSchema` → `checkoutPayloadSchema`. Membiarkan skema ini berdiri
 * berarti kontrak boundary yang menjanjikan jalur yang tidak ada, dan skema semacam itu akan
 * dipakai suatu hari oleh layar yang mengira endpoint-nya masih hidup.
 *
 * Yang hilang bersamanya dan TIDAK hilang dari sistem: aturan "walk-in wajib full payment".
 * Ia pindah ke tempat yang benar — server (`WALK_IN_PAYMENT_MISMATCH` pada `POST /receipts`,
 * `WALK_IN_NOT_SETTLED` pada `POST /checkout`) dan layar pembayaran mobile.
 */

// ── Koleksi read (dipakai validasi /sync/pull, §15.1) ────────────────────────
/** Data referensi baca-saja — lihat catatan pada `Province` (@anekasnack/types). */
export const provinceSchema = z.object({
  id: uuidSchema,
  code: z.string(),
  name: z.string(),
});

/**
 * Golongan harga sebagai PILIHAN — id, kode, nama, tanpa isinya (2 Sep 2026).
 *
 * Sengaja lebih ramping dari `priceCodeSchema` dan karena itu skemanya TERSENDIRI, alasan
 * yang sama dengan `syncPriceCodeItemSchema`: form outlet baru hanya perlu memilih satu
 * golongan, dan `itemCount`/`outletCount` di sana adalah angka agregat yang tak pernah
 * ikut terkirim ke perangkat.
 */
export const priceCodeOptionSchema = z.object({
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
  /** Termin pembayaran (hari) — sumber `dueDate` invoice outlet ini (D3). */
  paymentTermDays: z.number().int().nonnegative().nullish(),
  latitude: z.number().nullish(),
  longitude: z.number().nullish(),
  status: outletStatusSchema,
  createdAt: z.string().optional(),
});

/**
 * Payload `POST /outlets` dari perangkat sales (UC-S-05, 2 Sep 2026).
 *
 * Skema TULIS — cermin `OutletRequest.java`, bukan `outletSchema` di atas yang membaca
 * respons. Ia satu-satunya pagar yang berdiri sebelum entri masuk outbox: sesudah
 * tersimpan, satu-satunya yang menemukan cacatnya adalah server, lima percobaan kemudian,
 * jauh dari layar yang bisa memperbaikinya.
 *
 * `.strict()` — bukan kerewelan: `status` yang ikut terkirim akan DIABAIKAN server (ia
 * selalu menetapkan `ACTIVE` sendiri), dan payload yang diterima diam-diam padahal salah
 * satu fieldnya tak berarti apa-apa adalah cara paling halus melahirkan keyakinan keliru
 * di sisi klien.
 */
export const createOutletPayloadSchema = z
  .object({
    /**
     * Id dari KLIEN (pola J8) — WAJIB, dan itu inti kenapa pendaftaran offline bisa
     * langsung dilanjutkan kunjungan. Dokumen kunjungan harus menunjuk sebuah id, dan id
     * yang baru lahir di server belum ada di perangkat yang sedang tanpa sinyal.
     */
    id: uuidSchema,
    /**
     * Trip yang sedang berjalan — outlet disisipkan sebagai perhentian terakhir pada
     * rutenya. Absennya SAH: sales boleh mendaftarkan outlet di luar trip, dan yang
     * mengatakan konsekuensinya ("belum masuk rencana kunjungan") adalah layar.
     */
    tripId: uuidSchema.nullish(),
    name: z.string().trim().min(1).max(200),
    address: z.string().trim().min(1),
    city: z.string().trim().min(1).max(100),
    provinceId: uuidSchema,
    /**
     * Usulan golongan harga — OPSIONAL, dan kosong berarti harga dasar untuk seluruh
     * produk. Kosong adalah bentuk yang paling lazim.
     */
    priceCodeId: uuidSchema.nullish(),
    contactPerson: z.string().trim().max(100).nullish(),
    contactPhone: z.string().trim().max(20).nullish(),
    /**
     * Koordinat GPS. Boleh kosong: GPS yang gagal mengunci adalah KEADAAN, bukan galat —
     * menolak pendaftaran karenanya berarti toko yang benar-benar didatangi sales tidak
     * tercatat sama sekali. Rentangnya tetap dijaga; nilai di luar rentang bukan "GPS
     * lemah", melainkan angka yang salah tempat.
     */
    latitude: z.number().min(-90).max(90).nullish(),
    longitude: z.number().min(-180).max(180).nullish(),
  })
  .strict();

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
  oldestDueDate: isoDate.nullish(),
  // `PAID` IKUT — outlet lunas maupun yang belum pernah bertransaksi membalas status
  // itu. Tanpanya, setiap outlet sehat gagal validasi kontrak.
  status: z.enum(["PENDING", "PARTIAL", "OVERDUE", "PAID"]),
});

// ── Umur piutang `GET /receivables/aging` (FR-AR-04) ─────────────────────────
//
// Embernya dihitung sejak `invoices.issued_at`, BUKAN sejak jatuh tempo. Σ keempatnya
// selalu sama dengan `outstandingAmount` — invarian yang dijaga backend, jadi kontrak ini
// tidak menghitungnya ulang; ia hanya menolak nilai yang mustahil.
export const receivableAgingBucketsSchema = z.object({
  days0To30: rupiahSchema,
  days31To60: rupiahSchema,
  days61To90: rupiahSchema,
  over90: rupiahSchema,
});

/**
 * Baris daftar umur piutang. Skema TERSENDIRI, bukan `receivableSchema` yang ditambahi
 * ember — dua perbedaan yang justru menjadi alasannya ada:
 *
 * 1. `status` TANPA `PAID`. Daftar ini daftar PEKERJAAN: outlet tanpa piutang tidak
 *    menjadi baris, sehingga `PAID` mustahil terbit dari sini. Menerimanya "biar aman"
 *    akan meloloskan daftar-semua-outlet yang diam-diam menggantikannya.
 * 2. `outletId` WAJIB. Penjualan walk-in tak pernah berutang (quotation → invoice →
 *    receipt sekali jalan), jadi baris tanpa outlet tidak bisa lahir di sini.
 *
 * `outletName` `.nullish()`: outlet yang sudah dihapus tetap punya piutang — yang hilang
 * hanya namanya, bukan barisnya. `daysOverdue` datang dari backend (jam server memutuskan
 * ambang 30 hari), dan `.int()` saja tanpa `.nonnegative()` sebab invoice yang belum
 * jatuh tempo wajar dikirim sebagai null ATAU angka ≤ 0.
 */
export const receivableAgingSchema = z.object({
  outletId: uuidSchema,
  outletName: z.string().nullish(),
  outstandingInvoiceCount: z.number().int().nonnegative(),
  outstandingAmount: rupiahSchema,
  oldestDueDate: isoDate.nullish(),
  daysOverdue: z.number().int().nullish(),
  status: z.enum(RECEIVABLE_AGING_STATUSES),
  aging: receivableAgingBucketsSchema,
});

/**
 * Rekap dihitung DI DATABASE atas SELURUH hasil filter, bukan atas halaman yang tampil.
 * Semua nilai uang lewat `rupiahSchema` (nonnegative): `total_amount - paid_amount` pada
 * invoice `UNPAID`/`PARTIAL` tak pernah negatif, jadi angka negatif di sini menandakan
 * hitungan backend yang rusak — dan itu memang harus gagal validasi, bukan tampil.
 */
export const receivableAgingSummarySchema = z.object({
  outletCount: z.number().int().nonnegative(),
  totalOutstanding: rupiahSchema,
  days0To30: rupiahSchema,
  days31To60: rupiahSchema,
  days61To90: rupiahSchema,
  over90: rupiahSchema,
});

/**
 * Amplop `{ content, summary }` — pola yang sama dengan `expenseListSchema`. Bukan
 * `PageResponse` polos: rekap yang diambil terpisah membuat layar bisa memajang halaman
 * dan total dari dua keadaan yang berbeda.
 */
export const receivableAgingPageSchema = z.object({
  content: pageResponseSchema(receivableAgingSchema),
  summary: receivableAgingSummarySchema,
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

/**
 * Satu batang grafik "sales teratas" (§14.1, UC-O-23 K9).
 *
 * `totalSales` lewat `rupiahSchema`: backend HANYA menyertakan sales yang `totalSales > 0`,
 * jadi nilai negatif di sini berarti hitungannya rusak — dan itu memang harus gagal
 * validasi, bukan tampil sebagai batang yang menghadap ke bawah.
 */
export const topSalesSchema = z.object({
  salesUserId: uuidSchema,
  salesName: z.string(),
  totalSales: rupiahSchema,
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
  /**
   * WAJIB hadir (boleh array kosong), TIDAK `.nullish()`. Kartunya menjelaskan sendiri
   * kenapa kosong; membuat fieldnya opsional membuat "backend belum mengirim" dan "belum
   * ada yang menjual" terbaca sama persis di layar, padahal yang pertama adalah kerusakan.
   */
  topSales: z.array(topSalesSchema),
});

// ── Performance per sales (UC-O-23, §2.1–2.2) ────────────────────────────────
/**
 * Satu baris `GET /performance/sales`.
 *
 * Dua hal yang mudah "diperbaiki" keliru oleh kontributor berikutnya:
 *
 * 1. **`marginTrip` = `z.number().int()`, BUKAN `rupiahSchema`.** `rupiahSchema` menolak
 *    nilai negatif, sedangkan `totalSales − expenseTotal` yang minus adalah keadaan
 *    normal — sales sudah mengeluarkan biaya sebelum (atau tanpa) menjual. Selama sisi
 *    tulis penjualan belum ada (TECH_DEBT T-2) itu bahkan keadaan BAKU, sehingga
 *    `rupiahSchema` akan membuat layar gagal muat persis pada data yang ada sekarang.
 *    Jebakan yang sama sudah tertulis di `salesComparisonSchema.deltaAmount` dan
 *    `tripSummarySchema`.
 * 2. **`avgActivityDurationMinutes` `.nullable()`, bukan `.nullish()`.** `null` berarti
 *    tak ada satu pun kunjungan selesai — berbeda dari 0 menit (kunjungan yang selesai
 *    seketika). Kuncinya SELALU dikirim (record Java tanpa `@JsonInclude(NON_NULL)`),
 *    jadi ketiadaannya menandakan DTO lain, bukan sales tanpa kunjungan.
 */
export const salesPerformanceSchema = z.object({
  salesUserId: uuidSchema,
  salesName: z.string(),
  tripCount: z.number().int().nonnegative(),
  totalSales: rupiahSchema,
  invoiceCount: z.number().int().nonnegative(),
  outletVisited: z.number().int().nonnegative(),
  focValue: rupiahSchema,
  expenseTotal: rupiahSchema,
  marginTrip: z.number().int(),
  avgActivityDurationMinutes: z.number().int().nonnegative().nullable(),
  outstandingReceivable: rupiahSchema,
});

/**
 * Rekap yang dihitung server atas SELURUH sales, bukan atas baris yang tampil.
 *
 * **`avgActivityDurationMinutes` sengaja TIDAK ADA di sini** — rata-rata dari rata-rata
 * bukan rata-rata. Menambahkannya "biar seragam dengan baris" akan memajang angka yang
 * tak punya arti, dan tak ada yang terlihat salah karena satuannya tetap menit.
 *
 * `outletVisited` adalah distinct SE-PERUSAHAAN, bukan Σ kolom per baris: outlet yang
 * dilayani dua sales hanya dihitung sekali.
 */
export const salesPerformanceSummarySchema = z.object({
  salesCount: z.number().int().nonnegative(),
  periodFrom: isoDate,
  periodTo: isoDate,
  totalSales: rupiahSchema,
  invoiceCount: z.number().int().nonnegative(),
  outletVisited: z.number().int().nonnegative(),
  focValue: rupiahSchema,
  expenseTotal: rupiahSchema,
  /** BOLEH negatif — alasan identik dengan `salesPerformanceSchema.marginTrip`. */
  marginTrip: z.number().int(),
  outstandingReceivable: rupiahSchema,
});

/**
 * Amplop `{ content, summary }` — pola yang sama dengan `receivableAgingPageSchema` dan
 * `expenseListSchema`, tapi `content` SENGAJA `z.array(...)` polos dan **bukan
 * `pageResponseSchema`**.
 *
 * Alasannya bukan kemalasan backend: daftar ini PERINGKAT (`?sortBy=&order=`) atas
 * seluruh `SALES_STAFF` aktif, dan peringkat yang terpotong halaman bukan peringkat —
 * "sales terbaik bulan ini" yang kebetulan ada di halaman 2 tidak akan pernah terlihat.
 * Barisnya pun sebanyak jumlah staf, bukan sebanyak tabel transaksi. Menambahkan
 * `metadata` di sini akan menuntut backend memalsukannya.
 */
export const salesPerformanceListSchema = z.object({
  content: z.array(salesPerformanceSchema),
  summary: salesPerformanceSummarySchema,
});

/** KPI drill-down: kolom yang sama dengan satu baris daftar, tanpa identitas sales. */
export const salesPerformanceKpiSchema = z.object({
  tripCount: z.number().int().nonnegative(),
  totalSales: rupiahSchema,
  invoiceCount: z.number().int().nonnegative(),
  outletVisited: z.number().int().nonnegative(),
  focValue: rupiahSchema,
  expenseTotal: rupiahSchema,
  /** BOLEH negatif — alasan identik dengan `salesPerformanceSchema.marginTrip`. */
  marginTrip: z.number().int(),
  avgActivityDurationMinutes: z.number().int().nonnegative().nullable(),
  outstandingReceivable: rupiahSchema,
});

/**
 * Trip pada drill-down. Skema TERSENDIRI, bukan `tripSchema` yang ditambahi agregat:
 * bentuknya lebih ramping (tanpa `salesUserId`/`vanLocationId`/`notes`) dan `routeName`
 * di sini WAJIB — server sudah melabelinya `"—"` bila rutenya hilang, sedangkan
 * `tripSchema.routeName` justru `.nullish()`. Menyeragamkan keduanya akan memindahkan
 * keputusan label itu ke layar.
 */
export const performanceTripSchema = z.object({
  tripId: uuidSchema,
  routeId: uuidSchema,
  routeName: z.string(),
  // `z.enum(TRIP_STATUSES)` langsung, bukan `tripStatusSchema` — alias itu baru
  // dideklarasikan di bawah (§6) dan memakainya di sini akan meledak saat modul dimuat.
  status: z.enum(TRIP_STATUSES),
  plannedStartDate: isoDate,
  actualStartAt: z.string().nullish(),
  actualEndAt: z.string().nullish(),
  totalSales: rupiahSchema,
  invoiceCount: z.number().int().nonnegative(),
  expenseTotal: rupiahSchema,
  /** BOLEH negatif — alasan identik dengan `salesPerformanceSchema.marginTrip`. */
  marginTrip: z.number().int(),
  createdTz: createdTzSchema,
});

/**
 * Baris invoice pada drill-down (20 terbaru). Bukan `invoiceSchema`: di sini tak ada
 * `tripId`/`outletId`/`items`, dan `outletName` WAJIB — server melabelinya `"Walk-in"`
 * saat invoice tanpa outlet dan `"—"` saat outletnya dihapus, sama seperti `recentOrders`
 * §14.1. Membuatnya `.nullish()` mengembalikan keputusan label itu ke layar, dan dua
 * layar akan memutuskannya berbeda.
 */
export const performanceInvoiceSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  outletName: z.string(),
  totalAmount: rupiahSchema,
  paidAmount: rupiahSchema,
  status: invoiceStatusSchema,
  issuedAt: z.string(),
  createdTz: createdTzSchema,
});

/** Baris FOC pada drill-down (20 terbaru menurut `givenAt`). `outletName` sudah dilabeli server. */
export const performanceFocSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  outletName: z.string(),
  reason: z.enum(FOC_REASONS),
  totalValue: rupiahSchema,
  givenAt: z.string(),
  createdTz: createdTzSchema,
});

/**
 * Baris biaya pada drill-down (20 terbaru menurut `spentAt`). Tanpa outlet — biaya
 * melekat pada TRIP, bukan pada kunjungan. `amount` `positiveIntSchema` mengikuti
 * `expenseSchema`: sumbernya kolom yang sama dan backend menolak nol (`@Positive`).
 */
export const performanceExpenseSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  category: z.enum(EXPENSE_CATEGORIES),
  amount: positiveIntSchema,
  spentAt: z.string(),
  createdTz: createdTzSchema,
});

/**
 * `GET /performance/sales/{userId}` (§2.2). Keempat daftar WAJIB hadir (boleh kosong):
 * sales tanpa trip pada periode itu tetap punya halaman, dan array yang absen akan
 * membuat layar gagal muat pada sales yang justru paling perlu dilihat.
 *
 * TIDAK ADA field foto di mana pun (K11, TECH_DEBT T-13).
 */
export const salesPerformanceDetailSchema = z.object({
  salesUserId: uuidSchema,
  salesName: z.string(),
  periodFrom: isoDate,
  periodTo: isoDate,
  kpi: salesPerformanceKpiSchema,
  trips: z.array(performanceTripSchema),
  invoices: z.array(performanceInvoiceSchema),
  focTransactions: z.array(performanceFocSchema),
  expenses: z.array(performanceExpenseSchema),
});

// ── Live monitor trip (UC-O-18b, TECH_DEBT T-12) ─────────────────────────────
/**
 * Check-in TERAKHIR yang punya koordinat — titik yang dipajang di peta.
 *
 * **`latitude`/`longitude` TIDAK nullable di sini**, sengaja berbeda dari
 * `monitorActivitySchema`. Entri ini menurut definisinya adalah check-in yang PUNYA
 * koordinat; kunjungan yang GPS-nya gagal lock tetap terbaca di `activities`, ia hanya
 * tak bisa menjadi penanda peta. Melonggarkannya "biar aman" memaksa layar menangani
 * keadaan yang mustahil, lalu merender penanda di (0,0) — Teluk Guinea, bukan Aceh.
 *
 * **`outletId`/`outletName` `.nullable()` karena `WALK_IN` tak menunjuk outlet mana pun**,
 * dan itu keadaan NORMAL — bukan jaring untuk sesuatu yang tak diharapkan. Penjualan
 * walk-in ikut membawa koordinat seperti kunjungan lain (tak ada satu pun aturan di DDL,
 * payload, maupun service yang melarangnya), jadi ia BISA menjadi check-in berkoordinat
 * terakhir pada sebuah trip. Peta wajib bisa memajang titik yang tak punya nama outlet.
 */
export const lastCheckInSchema = z.object({
  activityId: uuidSchema,
  outletId: uuidSchema.nullable(),
  outletName: z.string().nullable(),
  latitude: z.number(),
  longitude: z.number(),
  checkInAt: isoDate,
  createdTz: createdTzSchema,
});

/**
 * Satu outlet pada RUTE trip. Daftar RENCANA, bukan daftar kejadian — outlet yang belum
 * disinggahi tetap jadi baris ber-`visited: false`, dan itulah yang dicari owner.
 *
 * `latitude`/`longitude` `.nullable()`: outlet boleh disetujui tanpa pernah dipetakan,
 * jadi peta harus bisa memajang rute yang sebagian titiknya tak diketahui alih-alih
 * gagal di boundary.
 */
export const monitorOutletSchema = z.object({
  outletId: uuidSchema,
  name: z.string(),
  sequenceOrder: z.number().int(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  visited: z.boolean(),
  /** Null selama `visited === false`. */
  visitedAt: isoDate.nullable(),
});

/**
 * Satu kunjungan sepanjang trip — lini masa di bawah peta.
 *
 * **`latitude`/`longitude` `.nullable()` karena SATU sebab, dan itu normal:** perangkat
 * boleh gagal mengunci GPS dalam 10 detik yang disediakan (R-06), sehingga kunjungannya
 * tetap tercatat tanpa titik. Menolaknya di boundary berarti seluruh trip yang pernah
 * kehilangan sinyal gagal dimuat. **Bukan** karena `WALK_IN`: penjualan walk-in ikut
 * membawa koordinat seperti kunjungan lain — yang membedakannya hanya `outletId` yang
 * kosong.
 *
 * `kind`/`serviceType`/`status` memakai `z.enum(...)` dari `@anekasnack/constants`, sama
 * dengan `activitySchema` di berkas ini — satu kunjungan tidak boleh punya dua kontrak
 * yang berbeda ketatnya hanya karena dibaca dari dua layar.
 */
export const monitorActivitySchema = z.object({
  id: uuidSchema,
  outletId: uuidSchema.nullable(),
  outletName: z.string().nullable(),
  kind: z.enum(ACTIVITY_KINDS),
  serviceType: z.enum(ACTIVITY_SERVICE_TYPES),
  status: z.enum(ACTIVITY_STATUSES),
  checkInAt: isoDate,
  /** Null selama kunjungan masih berjalan. */
  completedAt: isoDate.nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  /**
   * Berapa foto bukti yang menempel pada kunjungan ini. **Wajib, tidak nullable** —
   * kunjungan tanpa foto bernilai 0, dan 0 di sini adalah fakta ("sales tidak memotret"),
   * bukan ketiadaan data yang harus dibedakan darinya.
   *
   * Yang menyeberang batas ini sengaja hanya ANGKANYA, bukan URL-nya: UC-O-18 Exception E2
   * menetapkan foto bukti dicacah dan tidak pernah dirender di layar owner. Menambahkan
   * `photoUrls` di sini akan mengundang layar merendernya, dan monitor yang menunggu
   * berkas selesai diunduh berhenti menjadi layar pemantau.
   */
  photoCount: z.number().int().nonnegative(),
  createdTz: createdTzSchema,
});

/**
 * Satu dokumen yang terbit sepanjang trip.
 *
 * `amount` lewat `rupiahSchema`: nilai negatif di sini berarti hitungannya rusak. Pada
 * `SWAP` angkanya 0 dan itu BENAR — tukar barang sengaja tak menggerakkan uang sama
 * sekali, jadi nolnya bukan angka yang hilang.
 */
export const monitorDocumentSchema = z.object({
  type: z.enum(["QUOTATION", "INVOICE", "RECEIPT", "FOC", "SWAP"]),
  id: uuidSchema,
  docNo: z.string(),
  /** Null pada dokumen yang tak lahir dari satu kunjungan (mis. kuitansi lintas-invoice). */
  activityId: uuidSchema.nullable(),
  outletId: uuidSchema.nullable(),
  outletName: z.string().nullable(),
  amount: rupiahSchema,
  issuedAt: isoDate,
  createdTz: createdTzSchema,
});

/**
 * Rekap trip berjalan, dihitung SERVER.
 *
 * **`outletsVisited` / `routeOutletCount` adalah satu-satunya PECAHAN di layar ini, dan
 * kedua sisinya berlingkup sama**: pembilang se-trip, penyebut se-rute, keduanya tanpa
 * jendela harian. Pecahan yang sisi-sisinya berbeda lingkup tidak bisa diselamatkan oleh
 * label — aturan yang sudah dibayar mahal di dashboard sales (§14.3).
 *
 * **`offRouteVisits` SENGAJA tanpa penyebut.** Kunjungan di luar rute tak punya himpunan
 * rencana untuk dibandingkan; memakai `routeOutletCount` sebagai penyebutnya melahirkan
 * "4 dari 30" yang tak pernah dihitung siapa pun.
 */
export const tripMonitorSummarySchema = z.object({
  routeOutletCount: z.number().int().nonnegative(),
  outletsVisited: z.number().int().nonnegative(),
  offRouteVisits: z.number().int().nonnegative(),
  activityCount: z.number().int().nonnegative(),
  quotationValue: rupiahSchema,
  invoicedAmount: rupiahSchema,
  collectedAmount: rupiahSchema,
  outstandingAmount: rupiahSchema,
  expenseTotal: rupiahSchema,
  /** Sisa muatan van (pcs) — saldo stok, tak pernah negatif. */
  vanRemainingQty: z.number().int().nonnegative(),
  /** Null bila trip belum punya satu pun kunjungan. */
  lastActivityAt: isoDate.nullable(),
  /**
   * Zona pembuatan `lastActivityAt` — dipakai `formatDateTime(iso, tz)` supaya jam yang
   * dipajang adalah jam TEMPAT kunjungannya terjadi, berlabel WIB/WITA/WIT.
   *
   * **Hidup-mati BERSAMA `lastActivityAt`:** keduanya null bersamaan (trip belum punya
   * kunjungan), atau keduanya terisi bersamaan. Zona tanpa waktu tidak menerangkan apa
   * pun, dan waktu tanpa zona akan dipajang WIB tanpa label — salah satu setengah jam bagi
   * sales yang bekerja di WITA.
   *
   * Invarian itu dipegang BACKEND dan sengaja TIDAK ditegakkan `.refine()` di sini, pola
   * yang sama dengan `salesDashboardSchema`: respons yang melanggarnya adalah bug
   * pelabelan yang harus terlihat sebagai jam berlabel ganjil, bukan seluruh layar monitor
   * yang gagal muat — dan yang hilang saat itu justru peta yang sedang dipakai owner
   * memeriksa sales yang tak bisa dihubungi.
   */
  lastActivityTz: createdTzSchema.nullable(),
});

/**
 * `GET /trips/{id}/live-monitor` (UC-O-18b) — bundel tunggal, satu round-trip.
 *
 * **`serverTime` WAJIB, tidak nullable, dan bukan `.nullish()`.** Umur data lapangan
 * dihitung terhadap jam SERVER: sales bekerja tanpa sinyal, jadi yang terlihat di peta
 * SELALU berumur dan layar harus mengatakan berapa umurnya (UC-O-18 Alt-A). Jam browser
 * bisa meleset berjam-jam, dan yang dilaporkannya bukan "jam saya salah" melainkan "sales
 * baru saja check-in" pada trip yang diam sejak pagi. Payload tanpa field ini adalah
 * kerusakan yang harus gagal di boundary, bukan berdegradasi diam-diam.
 *
 * **`lastCheckIn` `.nullable()`, BUKAN `.nullish()`** — kuncinya selalu dikirim (record
 * Java tanpa `@JsonInclude(NON_NULL)`), jadi ketiadaannya menandakan DTO lain. `null`
 * berarti belum ada satu pun check-in berkoordinat: keadaan SAH (trip `PLANNED`), dan
 * peta wajib mengatakannya alih-alih tampil kosong tanpa keterangan.
 */
export const tripMonitorSchema = z.object({
  tripId: uuidSchema,
  status: z.enum(TRIP_STATUSES),
  salesUserId: uuidSchema,
  /**
   * NULLABLE, dan itu bukan kelonggaran melainkan koreksi (2 Sep 2026).
   *
   * `TripMonitorServiceImpl.salesName()`/`routeName()` mengembalikan `null` bila akunnya
   * atau rutenya tak lagi terbaca — user ter-soft-delete tidak dikembalikan
   * `UserClient.getUsers`, dan rute ter-soft-delete tidak dikembalikan `RouteClient`.
   * Sempat ditulis `z.string()`, sehingga payload yang SAH ditolak di boundary dan
   * SELURUH layar monitor jatuh ke `LoadError`: satu nama yang hilang menjatuhkan peta,
   * lini masa, dokumen, dan seluruh angkanya sekaligus — pada trip yang justru masih
   * perlu diperiksa. Yang menampilkan penggantinya adalah layar.
   */
  salesName: z.string().nullable(),
  routeId: uuidSchema,
  /** `null` dengan sebab yang sama dengan `salesName`. */
  routeName: z.string().nullable(),
  /** Null selama trip masih `PLANNED` — terisi sebagai AKIBAT muat van (UC-O-16 Alt-A). */
  actualStartAt: isoDate.nullable(),
  /** Null selama trip belum ditutup. */
  actualEndAt: isoDate.nullable(),
  serverTime: isoDate,
  lastCheckIn: lastCheckInSchema.nullable(),
  outlets: z.array(monitorOutletSchema),
  activities: z.array(monitorActivitySchema),
  documents: z.array(monitorDocumentSchema),
  summary: tripMonitorSummarySchema,
});

/**
 * Quotation / Stock In Slip (§8.1) — sisi BACA dibuka 14 Agu 2026 bersama halaman detail
 * kunjungan.
 *
 * **`invoice` adalah RINGKASAN, bukan invoice penuh.** Backend mengirim empat field
 * (`QuotationResponse.InvoiceSummary`); memakai `invoiceSchema` di sini akan menolak
 * SETIAP quotation ber-invoice, dan kegagalannya baru terlihat saat env diarahkan ke
 * backend nyata.
 *
 * **Item tanpa `productName`**, berbeda dari baris invoice — `QuotationResponse.Item`
 * memang tak membawanya. Kontrak yang menjanjikannya membuat layar merender "undefined".
 */
export const quotationInvoiceSummarySchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  totalAmount: rupiahSchema,
  status: invoiceStatusSchema,
});

export const quotationSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  /** Null untuk quotation yang tak lahir dari kunjungan (mis. trip lama). */
  activityId: uuidSchema.nullish(),
  outletId: uuidSchema.nullish(),
  tripId: uuidSchema.nullish(),
  /**
   * POTRET pembeli saat dokumen terbit — pada walk-in identitas satu-satunya, pada slip
   * outlet salinan nama & nomor toko PADA SAAT transaksi.
   *
   * **Bukan nama yang berlaku sekarang.** Yang terkini datang dari pelabelan server
   * (`outletName` di dokumen lain); kolom ini berguna justru saat pelabelan itu tak lagi
   * bisa menjawab — outlet yang berganti nama atau sudah dihapus.
   */
  customerName: z.string().nullish(),
  customerPhone: z.string().nullish(),
  isWalkIn: z.boolean().optional(),
  status: z.enum(QUOTATION_STATUSES),
  isReturned: z.boolean().optional(),
  subtotal: rupiahSchema,
  notes: z.string().nullish(),
  createdAt: z.string().optional(),
  /**
   * Baris SEKARANG membawa `productName` (14 Agu 2026) — sebelumnya sengaja tidak, dengan
   * alasan "layar bisa membacanya dari baris invoice".
   *
   * Alasan itu KELIRU tepat pada dokumen yang paling membutuhkannya: quotation
   * **konsinyasi** berstatus `PENDING` belum punya invoice sama sekali (invoice-nya baru
   * terbit lewat balance stock, §8.1), sehingga tak ada baris invoice untuk dibaca dan
   * barangnya cuma tampil sebagai "5 × Rp 27.500". Padahal konsinyasi berarti barang itu
   * FISIK berada di outlet, dan "apa yang kita titipkan di sana" justru satu-satunya
   * pertanyaan yang dijawab dokumen ini.
   */
  items: z.array(lineItemSchema).optional(),
  invoice: quotationInvoiceSummarySchema.nullish(),
  /**
   * Bentuk RAMPING dari `invoice` (26 Agu 2026) — muatan `/sync/pull` membawa id-nya saja.
   *
   * Dipertahankan sendiri alih-alih dirakit menjadi ringkasan palsu: nomor, nilai, dan status
   * tagihan BERUBAH, jadi ringkasan yang disalin ke slip akan basi diam-diam — dan yang basi
   * di sana adalah status LUNAS.
   */
  invoiceId: uuidSchema.nullish(),
  /**
   * Foto bukti barang yang diserahkan (24 Agu 2026) — OPSIONAL, dan `nullish` bukan
   * `.default([])`: dokumen yang terbit SEBELUM tanggal itu memang tak punya foto, dan
   * daftar kosong buatan tak bisa dibedakan dari "sudah dicek, memang tak ada".
   */
  photoUrls: z.array(z.string()).nullish(),
  createdTz: createdTzSchema,
});

// ── Dashboard gudang (§14.2) ─────────────────────────────────────────────────

/**
 * Satu baris `recentMovements` §14.2.
 *
 * SENGAJA bukan `stockMovementSchema`: backend mengirim bentuk yang lebih ramping di
 * sini (tanpa `docNo`, lokasi asal/tujuan, kondisi, maupun catatan). Memakai skema
 * penuh akan membuat kontrak menuntut field yang memang tidak pernah datang, sehingga
 * SELURUH dashboard gagal validasi karena kartu yang paling tidak penting.
 *
 * `qty` tanpa `nonnegative()`: penyesuaian opname memang bisa mengurangi.
 */
export const warehouseRecentMovementSchema = z.object({
  id: uuidSchema,
  productId: uuidSchema,
  productName: z.string(),
  qty: z.number().int(),
  movementType: z.enum(MOVEMENT_TYPES),
  refType: z.enum(MOVEMENT_REF_TYPES),
  createdAt: z.string(),
  createdTz: createdTzSchema,
});

/**
 * `todayMovements` menghitung BANYAKNYA KEJADIAN, bukan jumlah barang — karena itu
 * ketiganya `nonnegative()`, berbeda dari `qty` di atas. Batas "hari ini" ditentukan
 * backend di zona WIB (`DashboardPeriodRange.ZONE`), bukan di zona pembaca maupun
 * `createdTz` masing-masing baris: sebuah cacahan butuh SATU jendela, dan batas
 * per-baris membuat dua mutasi pada detik yang sama jatuh ke hari yang berbeda.
 */
export const warehouseDashboardSchema = z.object({
  totalProducts: z.number().int().nonnegative(),
  totalStockValue: rupiahSchema,
  todayMovements: z.object({
    in: z.number().int().nonnegative(),
    out: z.number().int().nonnegative(),
    adjustment: z.number().int().nonnegative(),
  }),
  lowStockItems: z.array(lowStockItemSchema),
  recentMovements: z.array(warehouseRecentMovementSchema),
});

// ── Dashboard sales (§14.3, UC-S-04) ─────────────────────────────────────────

/**
 * Trip yang sedang dijalani sales, pada `GET /dashboard/sales`.
 *
 * SENGAJA bukan `tripSchema` yang dipangkas: bentuk ini hanya lima field dan salah satunya
 * (`currentDay`) bahkan tidak ada di tabel trip — ia dihitung server terhadap hari ini.
 * Memakai skema trip penuh akan menuntut `salesUserId`/`vanLocationId`/`createdTz` yang
 * memang tidak pernah datang di kartu ini.
 *
 * `status` memakai `z.enum(TRIP_STATUSES)` langsung, BUKAN alias `tripStatusSchema` —
 * alias itu baru dideklarasikan di §6 di bawah, dan memakainya di sini akan meledak saat
 * modul dimuat (jebakan yang sama sudah tertulis di `performanceTripSchema`).
 */
export const salesDashboardActiveTripSchema = z.object({
  id: uuidSchema,
  routeName: z.string(),
  status: z.enum(TRIP_STATUSES),
  /**
   * `nonnegative()`, bukan `positive()`: **0 berarti trip belum berangkat** (hari ini
   * masih sebelum `plannedStartDate`). Menolak 0 akan menggagalkan seluruh dashboard
   * pada pagi hari keberangkatan — persis saat sales paling sering membukanya.
   */
  currentDay: z.number().int().nonnegative(),
  /**
   * `.nullable()`, dan `null` BUKAN 0: trip tanpa `plannedEndDate` memang tak punya
   * lama rencana. `.nullable()` bukan `.nullish()` — kuncinya SELALU dikirim (record
   * Java tanpa `@JsonInclude(NON_NULL)`), jadi ketiadaan kunci menandakan DTO lain,
   * bukan trip tanpa rencana selesai. Alasan yang sama dengan
   * `salesPerformanceSchema.avgActivityDurationMinutes`.
   */
  totalDays: z.number().int().nonnegative().nullable(),
});

/**
 * `GET /dashboard/sales` (§14.3) — **TANPA `?period=`**.
 *
 * Parameter periode DIHAPUS, dan itu keputusan bentuk. Dashboard ini potret TRIP
 * BERJALAN, bukan laporan periode: yang ditanyakan sales adalah "sudah berapa yang
 * terkumpul sejak berangkat, dan berapa uang fisik yang harus saya setor nanti".
 * Memotong satu trip menjadi hari/bulan tidak menjawab satu pun dari keduanya, dan
 * pemilih periode di atas angka-angka ini membuat setiap angka harus disertai
 * keterangan lingkup yang berbeda-beda.
 *
 * **Tiga lingkup berbeda hidup berdampingan, dan itu bukan kelalaian:**
 * - trip berjalan → `totalSales`, `totalCollected`, `cashOnHand`, `totalExpense`,
 *   `newDebt`, `outletsVisited`, `routeOutletCount`, `outletsToVisit`;
 * - HARI INI → `outletsVisitedToday`, dan hanya itu;
 * - sepanjang waktu, LINTAS trip → `outstandingReceivablesOutlets`.
 *
 * Tanpa trip berjalan: `activeTrip` null dan seluruh angka trip 0, TETAPI
 * `outstandingReceivablesOutlets` tetap terisi.
 *
 * **Dua pasang angka saling MEMUAT**, dan kontrak ini tidak bisa menegakkannya — layar
 * yang wajib mengatakannya: `cashOnHand ⊆ totalCollected` (tunai adalah bagian dari
 * seluruh penagihan) dan `newDebt ⊆ outstandingReceivablesOutlets` (utang baru adalah
 * bagian dari saldo). Dua angka bersebelahan yang saling memuat akan dijumlahkan
 * pembacanya bila tidak dikatakan.
 *
 * **Tidak ada satu pun `.catch()`/toleransi di sini**, mengikuti keputusan yang sama
 * dengan `ownerDashboardSchema` dan `warehouseDashboardSchema` — tak ada satu pun skema
 * di paket ini yang memakainya. Kartu yang diam-diam diganti nilai cadangan akan memajang
 * "Rp 0" yang tak bisa dibedakan dari hari tanpa penjualan, dan itu persis angka yang
 * dipakai sales memutuskan apakah setorannya sudah benar. Kegagalan bentuk harus terlihat
 * di boundary, bukan menjadi nol yang meyakinkan.
 *
 * Dua hal yang SENGAJA tidak ada di respons ini:
 * - **muatan van** — dibaca layar langsung dari `GET /stock/balances?locationId=`
 *   (izin `stock:view` sudah dipegang sales) dan di-cache per (produk, kondisi); ringkasan
 *   qty tanpa rincian kondisi tidak cukup untuk menawarkan barang di depan outlet;
 * - **jumlah antrean outbox** — keadaan PERANGKAT, dan server tak pernah tahu ada berapa
 *   mutasi yang belum terkirim.
 */
export const salesDashboardSchema = z.object({
  /** `null` = sales sedang tidak bertrip. Keadaan SAH, bukan gagal muat. */
  activeTrip: salesDashboardActiveTripSchema.nullable(),
  /** Σ quotation trip ini — barang yang KELUAR ke outlet, bukan uang tertagih. */
  totalSales: rupiahSchema,
  /** Σ receipt trip ini (tunai + transfer). */
  totalCollected: rupiahSchema,
  /** Σ receipt TUNAI trip ini — uang fisik yang harus disetor saat tutup trip. */
  cashOnHand: rupiahSchema,
  totalExpense: rupiahSchema,
  /**
   * SALDO seluruh tagihan belum lunas, LINTAS trip. Sengaja `rupiahSchema`: piutang yang
   * negatif berarti hitungan backend rusak (sistem ini tak mengenal saldo kredit outlet),
   * dan itu memang harus gagal validasi alih-alih tampil.
   */
  outstandingReceivablesOutlets: rupiahSchema,
  /** Invoice terbit di trip ini yang belum lunas — BAGIAN dari angka di atas. */
  newDebt: rupiahSchema,
  /**
   * Keempatnya CACAHAN outlet, bukan uang — `nonnegative()` karena himpunan tak pernah
   * beranggota negatif.
   *
   * `outletsVisited` dan `outletsToVisit` keduanya diukur terhadap RUTE sepanjang trip,
   * sehingga `outletsVisited + outletsToVisit === routeOutletCount`. Invarian itu dipegang
   * BACKEND dan sengaja tidak ditegakkan `.refine()` di sini: sebuah respons yang
   * melanggarnya adalah bug hitungan yang harus terlihat sebagai angka ganjil di layar,
   * bukan dashboard yang gagal muat seluruhnya di tangan sales yang sedang di jalan.
   *
   * `outletsVisitedToday` mencacah himpunan yang BERBEDA — distinct hari ini, tanpa
   * dibatasi rute (walk-in dan outlet luar rute ikut). Ia karena itu tidak punya penyebut
   * dan tidak boleh dipasangkan dengan `routeOutletCount`.
   */
  outletsVisited: z.number().int().nonnegative(),
  outletsVisitedToday: z.number().int().nonnegative(),
  routeOutletCount: z.number().int().nonnegative(),
  outletsToVisit: z.number().int().nonnegative(),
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

/**
 * Stock opname (§5.4) — hasil hitung fisik satu lokasi.
 *
 * `systemQty` ditetapkan SERVER saat opname dibuat (dibaca dari `stock_balances`), bukan
 * dikirim klien; `discrepancy` kolom generated di DB. Ketiganya ikut di response karena
 * layar riwayat harus bisa memperlihatkan dasar koreksinya tanpa menghitung ulang —
 * saldo hari ini sudah berubah oleh koreksi itu sendiri.
 *
 * `discrepancy` tanpa `nonnegative()`: selisih KURANG justru temuan yang paling penting.
 *
 * `tripId` & `notes` `.nullish()` — keduanya ada di request dan di tabel, tetapi
 * `StockOpnameResponse` backend TIDAK mengembalikannya. Ditulis longgar supaya kontrak
 * tidak pecah bila kelak ditambahkan, dan supaya layar tidak menjanjikan keduanya ada.
 */
export const stockOpnameItemSchema = z.object({
  productId: uuidSchema,
  condition: conditionSchema,
  systemQty: z.number().int(),
  actualQty: z.number().int().nonnegative(),
  discrepancy: z.number().int(),
});

export const stockOpnameSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  locationId: uuidSchema,
  opnameDate: isoDate,
  tripId: uuidSchema.nullish(),
  status: z.enum(OPNAME_STATUSES),
  notes: z.string().nullish(),
  items: z.array(stockOpnameItemSchema),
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
/**
 * `movingAverage30` dan `estimatedDaysCover` INTEGER, meski keduanya rata-rata.
 *
 * Dulu keduanya `z.number()` longgar dengan alasan "rata-rata bukan uang, memaksakan
 * integer akan membulatkan 0,3 hari jadi 0 hari". Alasan itu gugur: `ForecastServiceImpl`
 * sudah membulatkan DI SUMBERNYA — `Math.ceil` untuk rata-rata (supaya 0,4/hari tidak
 * jatuh ke 0 lalu terbaca "aman selamanya") dan pembagian integer untuk daysCover. Pecahan
 * yang dikhawatirkan itu tidak pernah bisa keluar dari backend, sehingga kontrak longgar
 * tidak melindungi apa pun — ia hanya membuat fixture mock berdesimal lolos diam-diam dan
 * memajang "0,34 hari" yang mustahil muncul di mode backend nyata.
 *
 * `estimatedDaysCover` juga bisa bernilai SENTINEL 999 (`DAYS_COVER_CAP`) saat produk
 * praktis tak pernah terjual. Itu bukan angka hari — layar wajib menerjemahkannya.
 */
export const productForecastSchema = z.object({
  productId: uuidSchema,
  productName: z.string(),
  movingAverage30: z.number().int(),
  currentStock: z.number().int(),
  estimatedDaysCover: z.number().int(),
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

// ── Lokasi stok (§5.5) ───────────────────────────────────────────────────────
/**
 * `metadata` milik entity backend sengaja TIDAK ikut: satu-satunya pemakainya adalah
 * lokasi titip, isinya JSON bebas, dan layar mana pun yang menampilkannya akan mulai
 * bergantung pada bentuk yang justru dibiarkan bebas (`StockLocationResponse`).
 */
export const stockLocationSchema = z.object({
  id: uuidSchema,
  type: z.enum(STOCK_LOCATION_TYPES),
  name: z.string(),
  /** Hanya terisi bila `type === "VAN"` — sales pemilik van itu. */
  ownerUserId: uuidSchema.nullish(),
  /**
   * WAJIB. Dropdown "lokasi van" pada form Buat trip menyaring van nonaktif, dan
   * field yang boleh absen membuat penyaringan itu diam-diam meloloskan semuanya.
   */
  isActive: z.boolean(),
});

/** `GET /stock/locations` membalas List polos — instalasi ini punya dua baris lokasi. */
export const stockLocationListSchema = z.array(stockLocationSchema);

// ── Trip, muat van, cargo, top-up, titip (§6) ────────────────────────────────
const tripStatusSchema = z.enum(TRIP_STATUSES);

/**
 * Satu KEMASAN dalam packing list — bukan satu baris ledger stok.
 *
 * `productId` sengaja TIDAK dipaksa unik antar baris: dua kardus berisi produk yang
 * sama adalah bentuk paling lazim di gudang, dan stok menerimanya sebagai SATU
 * movement agregat. Kontrak yang menuntut keunikan akan menolak dokumen yang benar.
 */
export const packingListItemSchema = z.object({
  /** Ada pada respons (baris tersimpan), tak ada pada payload kirim. */
  id: uuidSchema.optional(),
  packageLabel: z.string().nullish(),
  packageType: z.enum(PACKAGE_TYPES),
  productId: uuidSchema,
  qty: positiveIntSchema,
  condition: conditionSchema,
  /** Kilogram — PECAHAN, tidak boleh ikut aturan integer Rupiah. */
  weightKg: z.number().nullish(),
});

/**
 * `TripResponse` (§6.1). `routeName`/`salesUserName` dilengkapi backend secara BATCH
 * dan boleh null bila rujukannya sudah tidak ada — layar menampilkan id-nya sebagai
 * cadangan alih-alih menjatuhkan barisnya.
 */
export const tripSchema = z.object({
  id: uuidSchema,
  routeId: uuidSchema,
  routeName: z.string().nullish(),
  salesUserId: uuidSchema,
  salesUserName: z.string().nullish(),
  /** WAJIB: `trips.van_location_id` NOT NULL (V009), `@NotNull` di request. */
  vanLocationId: uuidSchema,
  status: tripStatusSchema,
  plannedStartDate: isoDate,
  plannedEndDate: isoDate.nullish(),
  /** Null selama `PLANNED`: terisi sebagai AKIBAT muat van, bukan aksi "Mulai trip". */
  actualStartAt: z.string().nullish(),
  actualEndAt: z.string().nullish(),
  notes: z.string().nullish(),
  createdTz: createdTzSchema,
});

/**
 * `TripDetailResponse.Summary` (§6.1) — agregat BERJALAN.
 *
 * Semua bertipe `z.number().int()`, BUKAN `rupiahSchema`: `expectedDeposit` =
 * `totalCashCollected − totalExpense` dan selama sisi tulis penjualan belum ada
 * (TECH_DEBT T-2) hasilnya NEGATIF — sales sudah mengeluarkan uang, belum menyetor
 * apa pun. `rupiahSchema` yang nonnegative akan menolak keadaan yang justru baku.
 */
export const tripSummarySchema = z.object({
  totalSales: z.number().int(),
  totalCashCollected: z.number().int(),
  totalTransferCollected: z.number().int(),
  totalOutstandingReceivable: z.number().int(),
  totalExpense: z.number().int(),
  expectedDeposit: z.number().int(),
});

/** `GET /trips/{id}` — trip beserta ringkasan berjalannya. */
export const tripDetailSchema = tripSchema.extend({ summary: tripSummarySchema });

/**
 * `VanLoadingResponse` (§6.1). `tripStatus` ikut karena muat van MENGUBAHNYA menjadi
 * `IN_PROGRESS` sebagai akibat — tanpa itu layar gudang harus memuat ulang trip hanya
 * untuk mengetahui apa yang baru saja dilakukannya sendiri.
 */
export const vanLoadingSchema = z.object({
  id: uuidSchema,
  tripId: uuidSchema,
  tripStatus: tripStatusSchema,
  /**
   * Terisi pada response CREATE, null pada riwayat (`GET /trips/{id}/van-loadings`).
   *
   * Gudang asal tidak pernah disimpan di `trip.trip_van_loadings` — ia hanya hidup di
   * movement yang lahir dari dokumen ini. Backend memilih mengaku tidak tahu daripada
   * menebaknya dari "gudang satu-satunya", yang akan membuat riwayat diam-diam salah
   * lokasi begitu gudang kedua dibuka. Karena itu layar tak boleh memajangnya.
   */
  sourceLocationId: uuidSchema.nullish(),
  vanLocationId: uuidSchema,
  loadedAt: z.string(),
  notes: z.string().nullish(),
  items: z.array(packingListItemSchema),
  createdTz: createdTzSchema,
});

/** `TripClosureResponse` (§6.1) — rekap final, angka boleh nol tapi tak boleh pecahan. */
export const tripClosureSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  tripId: uuidSchema,
  totalSales: z.number().int(),
  totalCashCollected: z.number().int(),
  totalTransferCollected: z.number().int(),
  totalOutstandingReceivable: z.number().int(),
  totalExpense: z.number().int(),
  cashDeposited: rupiahSchema,
  closedAt: z.string(),
  createdTz: createdTzSchema,
});

/**
 * Satu baris jumlah TERIMA — `CargoShipmentResponse.ReceivedItem` /
 * `CargoPickupResponse.Item` (§6.2).
 *
 * `qty` sengaja **non-negatif, bukan `positiveIntSchema`**: baris yang dikirim tetapi
 * tidak diterima sama sekali tetap terbit dengan `qty: 0`. Menolaknya di sini akan
 * membuang justru selisih yang paling besar — "0 dari 60" hilang sementara "50 dari 60"
 * lolos, sehingga kegagalan terburuk jadi satu-satunya yang tak terlihat.
 *
 * `variance` = `qty - shippedQty`, dihitung DATABASE (kolom GENERATED) dan boleh negatif
 * (kurang terima) maupun positif (lebih terima). Layar TIDAK menghitungnya ulang dari
 * kedua angka di sebelahnya — dua sumber untuk satu angka pasti menyimpang suatu hari.
 */
export const cargoReceivedItemSchema = z.object({
  productId: uuidSchema,
  condition: conditionSchema,
  qty: z.number().int().nonnegative(),
  shippedQty: z.number().int().nonnegative(),
  variance: z.number().int(),
});

/**
 * `CargoShipmentResponse` (§6.2).
 *
 * `CARGO_STATUSES` hanya memuat `IN_TRANSIT`/`PICKED_UP`/`CANCELED` — **tidak ada
 * `ARRIVED`** (dibuang 19 Jul 2026). Gudang tak punya cara mengetahui kapan barang
 * tiba di loket, jadi status itu akan selalu diisi tebakan; kontrak ikut menolaknya
 * supaya ia tidak diam-diam kembali lewat fixture mock.
 */
export const cargoShipmentSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  tripId: uuidSchema,
  topupRequestId: uuidSchema.nullish(),
  expedition: z.string().nullish(),
  trackingNo: z.string().nullish(),
  destinationCity: z.string().nullish(),
  destinationLoket: z.string().nullish(),
  shippedAt: z.string().nullish(),
  estimatedArrivalAt: z.string().nullish(),
  /** Dasar tarif ekspedisi, bukan angka stok — kilogram, boleh pecahan. */
  totalWeightKg: z.number().nullish(),
  status: z.enum(CARGO_STATUSES),
  /** Catatan GUDANG, ditulis saat kiriman dibuat — bukan catatan sales. */
  notes: z.string().nullish(),
  items: z.array(packingListItemSchema),
  /** Kapan sales mengambilnya; absen selama masih `IN_TRANSIT`. */
  pickedAt: z.string().nullish(),
  /**
   * Catatan SALES saat mengambil. Namanya sengaja BUKAN `notes`: dua field bernama sama
   * di satu respons adalah cara termurah membuat catatan sales terbaca sebagai catatan
   * gudang, dan keduanya memang berdampingan di kartu riwayat.
   */
  pickupNotes: z.string().nullish(),
  /**
   * Jumlah terima per (produk, kondisi); absen selama belum diambil — **dan juga pada
   * kiriman yang diambil SEBELUM `trip.cargo_pickup_items` ada**. Layar wajib mengaku
   * tidak tahu untuk keduanya, bukan menyamakan `items` (surat jalan) dengan jumlah
   * terima. Array KOSONG tak pernah dikirim backend: ia akan terbaca "diambil, tidak
   * menerima apa pun".
   */
  receivedItems: z.array(cargoReceivedItemSchema).nullish(),
  createdTz: createdTzSchema,
});

/**
 * `CargoPickupResponse` (§6.2) — hasil sales mengambil kiriman di loket.
 *
 * Tidak membawa `titipItems`: sisa yang tak muat di van adalah dokumen TERSENDIRI
 * (`POST /stock/titips` dengan `sourceLocationId` = lokasi transit cargo), bukan bagian
 * dari pengambilan. Menggabungkannya akan membuat satu dokumen memindahkan stok ke dua
 * arah sekaligus, dan riwayatnya tak lagi bisa menjawab "berapa yang benar-benar naik van".
 */
export const cargoPickupSchema = z.object({
  id: uuidSchema,
  shipmentId: uuidSchema,
  /** Selalu `PICKED_UP` sesudah berhasil — dibawa agar layar tak perlu memuat ulang. */
  shipmentStatus: z.enum(CARGO_STATUSES),
  vanLocationId: uuidSchema,
  pickedAt: z.string(),
  notes: z.string().nullish(),
  /**
   * Diterima per (produk, kondisi) — BUKAN per kemasan. Barang yang dibuka di loket
   * sudah kehilangan identitas kardusnya, dan memaksa label di sini berarti sales
   * mengarang nomor kemasan yang tak lagi bisa dicocokkan dengan apa pun.
   *
   * Berisi GABUNGAN kunci surat jalan dan yang diterima, jadi barisnya bisa lebih banyak
   * daripada yang dikirim sales: produk yang dikirim tapi tidak diterima sama sekali
   * kembali sebagai `qty: 0`, dan produk yang tak pernah dikirim sebagai `shippedQty: 0`.
   */
  receivedItems: z.array(cargoReceivedItemSchema),
  createdTz: createdTzSchema,
});

export const topupRequestItemSchema = z.object({
  id: uuidSchema.optional(),
  productId: uuidSchema,
  productName: z.string().nullish(),
  qty: positiveIntSchema,
  /**
   * WAJIB meski masih 0. Ia dipajang berdampingan dengan `qty` supaya "terpenuhi
   * sebagian" terbaca sebagai ANGKA, bukan hanya label status — dan field yang boleh
   * absen membuat permintaan yang baru masuk menampilkan "— dari 120".
   */
  fulfilledQty: z.number().int().nonnegative(),
});

/**
 * `TopupRequestResponse` (§6.3). Status bergerak SENDIRI ke `FULFILLED`/
 * `PARTIALLY_FULFILLED` saat gudang menerbitkan cargo yang menyebut permintaan ini;
 * satu-satunya aksi manual adalah `REJECTED` (alasan wajib di sisi backend).
 */
export const topupRequestSchema = z.object({
  id: uuidSchema,
  tripId: uuidSchema,
  requestedByUserId: uuidSchema,
  requestedByUserName: z.string().nullish(),
  /** USULAN loket tujuan, bukan keputusan — gudang yang menetapkan tujuan aktual. */
  destination: z.string().nullish(),
  notes: z.string().nullish(),
  status: z.enum(TOPUP_STATUSES),
  rejectReason: z.string().nullish(),
  /** Cargo yang memenuhi; null selama `PENDING`/`REJECTED`. */
  cargoShipmentId: uuidSchema.nullish(),
  requestedAt: z.string(),
  items: z.array(topupRequestItemSchema),
  createdTz: createdTzSchema,
});

export const stockTitipItemSchema = z.object({
  id: uuidSchema.optional(),
  packageLabel: z.string().nullish(),
  packageType: z.enum(PACKAGE_TYPES).optional(),
  productId: uuidSchema,
  productName: z.string().nullish(),
  condition: conditionSchema,
  qty: positiveIntSchema,
  /**
   * Sudah terambil kembali; `qty - pickedQty` adalah sisanya. Boleh absen (belum
   * pernah diambil), tapi tak boleh negatif.
   */
  pickedQty: z.number().int().nonnegative().nullish(),
  weightKg: z.number().nullish(),
});

/**
 * `StockTitipResponse` (§6.4). **Titip = parkir stok**, BUKAN konsinyasi.
 *
 * `status` tetap `OPEN` selama masih ada sisa di baris mana pun — termasuk setelah
 * tripnya DITUTUP (UC-O-17 Alt-A). Barang perusahaan yang masih berada di tempat orang
 * lain tidak boleh hilang dari daftar hanya karena tripnya selesai.
 */
export const stockTitipSchema = z.object({
  id: uuidSchema,
  tripId: uuidSchema,
  sourceLocationId: uuidSchema,
  titipLocationId: uuidSchema,
  /** Dibawa ulang agar layar tak perlu memanggil daftar lokasi demi satu label. */
  titipPlaceName: z.string().nullish(),
  titipedAt: z.string(),
  notes: z.string().nullish(),
  status: z.enum(TITIP_STATUSES),
  items: z.array(stockTitipItemSchema),
  createdTz: createdTzSchema,
});

/**
 * `TitipPickupResponse` (§6.4) — pengambilan titipan, boleh SEBAGIAN.
 *
 * `titipStatus` ikut dibawa karena ia bergerak sebagai AKIBAT: `PICKED_UP` hanya saat
 * seluruh baris habis. Tanpa itu layar harus memuat ulang titipnya hanya untuk tahu
 * apakah yang barusan diambil sudah menutup dokumennya.
 */
export const titipPickupSchema = z.object({
  titipId: uuidSchema,
  titipStatus: z.enum(TITIP_STATUSES),
  vanLocationId: uuidSchema,
  pickedAt: z.string(),
  notes: z.string().nullish(),
  items: z.array(
    z.object({
      /** Baris titip, BUKAN produk: satu produk boleh punya beberapa baris (dua kardus). */
      titipItemId: uuidSchema,
      productId: uuidSchema,
      qty: positiveIntSchema,
      pickedQty: z.number().int().nonnegative(),
      remainingQty: z.number().int().nonnegative(),
    }),
  ),
  createdTz: createdTzSchema,
});

// ── Biaya trip (§12) ─────────────────────────────────────────────────────────
export const expenseSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  tripId: uuidSchema,
  category: z.enum(EXPENSE_CATEGORIES),
  /** Positif: biaya bernilai nol bukan pengeluaran, dan backend menolaknya (`@Positive`). */
  amount: positiveIntSchema,
  photoUrl: z.string().nullish(),
  spentAt: z.string(),
  notes: z.string().nullish(),
  createdTz: createdTzSchema,
});

/**
 * Rekap `GET /expenses` (§12.2) — dihitung DI DATABASE (`group by`) atas SELURUH hasil
 * filter, bukan atas halaman yang sedang tampil.
 *
 * `byCategory` PARSIAL: backend hanya menyertakan kategori yang benar-benar punya
 * pengeluaran, jadi trip tanpa biaya penginapan tak membawa kunci `LODGING` sama
 * sekali. Menuntut ketujuh kunci akan menolak hampir semua trip nyata.
 */
export const expenseListSummarySchema = z.object({
  totalAmount: rupiahSchema,
  /**
   * `partialRecord`, BUKAN `record`. Di Zod 4 `z.record` berkunci enum bersifat
   * EKSAUSTIF — ia menuntut ketujuh kategori hadir, sehingga trip tanpa biaya
   * penginapan (yakni hampir semua trip) akan ditolak. Kuncinya tetap terbatas pada
   * katalog, jadi kategori karangan tetap gagal validasi.
   */
  byCategory: z.partialRecord(z.enum(EXPENSE_CATEGORIES), z.number().int()),
});

/**
 * Amplop `GET /expenses`: daftar + rekapnya berdampingan.
 *
 * Bukan `PageResponse` polos — rekap HARUS menyertai daftarnya, dan menaruhnya di
 * permintaan terpisah berarti layar bisa menampilkan halaman dan rekap dari dua
 * keadaan yang berbeda.
 */
export const expenseListSchema = z.object({
  content: pageResponseSchema(expenseSchema),
  summary: expenseListSummarySchema,
});

// ── Payload mutasi lapangan sales (§15.3) ────────────────────────────────────
//
// Kelima skema di bawah memvalidasi apa yang DIKIRIM mobile, bukan apa yang dibalas
// server. Ia dipakai SEBELUM entri masuk outbox, dan itulah seluruh alasannya ada:
// begitu payload tersimpan di antrean, satu-satunya yang menemukan cacatnya adalah
// server — 5× percobaan kemudian, jauh dari layar yang bisa memperbaikinya, dan
// seringkali saat sales sudah pindah outlet. Menolak di titik pencatatan berarti orang
// yang tahu jawabannya masih berdiri di depan barangnya.
//
// Semuanya membawa `createdTz` karena SETIAP request DTO backend menuntutnya
// (`@NotBlank @ValidTimeZone`), dan klien-lah yang mengirimnya — bukan server. Server
// berjalan di UTC (`UtcTimeZoneVerifier`), jadi zona yang dibaca di sana akan membuat
// dokumen tampil 7 jam meleset dari kejadiannya.

/** `POST /expenses` (§12.1). */
export const createExpensePayloadSchema = z.object({
  tripId: uuidSchema,
  category: z.enum(EXPENSE_CATEGORIES),
  /** `@Positive` di backend: biaya nol bukan pengeluaran. */
  amount: positiveIntSchema,
  /** Opsional — backend memakai waktu sekarang bila absen. */
  spentAt: z.string().nullish(),
  notes: z.string().nullish(),
  createdTz: createdTzSchema,
});

/**
 * `POST /activities` (§7.1) — pembuka sebuah episode kerja lapangan.
 *
 * **`id` dibuat KLIEN** (keputusan 21 Agu 2026), dan itu satu-satunya skema payload di
 * berkas ini yang begitu. Sebabnya: seluruh dokumen yang menempel pada kunjungan —
 * quotation, checkout, swap, foto susulan — menunjuk `activityId`. Selama id-nya baru ada
 * setelah server menjawab, tak satu pun dari mereka bisa diantrekan di lapangan tanpa
 * sinyal, sebab tidak ada apa pun yang bisa ditunjuk.
 *
 * **DUA bentuk sejak 26 Agu 2026**: `OUTLET_VISIT` (check-in di sebuah toko) dan `WALK_IN`
 * (penjualan kepada pembeli perorangan di depan van). Keduanya memakai rantai dokumen yang
 * SAMA — endpoint `POST /walk-in-sales` yang dulu dijanjikan kontrak dicabut — dan hanya
 * berbeda dua hal: walk-in tak punya balance stock, dan tagihannya wajib dibayar di tempat.
 */
export const checkInPayloadSchema = z
  .object({
    id: uuidSchema,
    tripId: uuidSchema,
    /**
     * Jenis episode. Disilang-validasi dengan `outletId` di `superRefine` di bawah, dan itu
     * bukan formalitas: bila walk-in disimpulkan dari "`outletId` kosong", satu check-in
     * outlet yang kehilangan parameter URL-nya akan mengantre sebagai penjualan di van —
     * dokumennya sah, tak ada layar yang terlihat salah, dan kunjungan itu lenyap dari
     * `COUNT(DISTINCT outlet_id)` yang menghitung "outlet dikunjungi".
     */
    kind: z.enum(ACTIVITY_KINDS),
    /** Wajib pada `OUTLET_VISIT`, wajib KOSONG pada `WALK_IN`. */
    outletId: uuidSchema.nullish(),
    /**
     * `CLOSED` = outlet tertutup saat didatangi. Kunjungan yang SAH, jadi ia langsung
     * `COMPLETED` di server — bukan `CANCELED`, yang berarti "catatan ini keliru".
     * Pada `WALK_IN` server memaksanya `NORMAL`: "toko tutup" tak punya arti di depan van.
     */
    serviceType: z.enum(ACTIVITY_SERVICE_TYPES),
  /**
   * Null bila perangkat gagal mengunci GPS (R-06). Mewajibkannya menghalangi kunjungan di
   * tempat bersinyal buruk — persis tempat yang paling sering didatangi.
   */
    checkInLat: z.number().nullish(),
    checkInLng: z.number().nullish(),
    /** Opsional — backend memakai waktu terima bila absen. */
    checkInAt: z.string().nullish(),
    notes: z.string().nullish(),
    /**
     * Foto saat TIBA, opsional (revisi FR-ACT-01b). Berisi URI lokal saat mengantre; mesin
     * sinkron menukarnya dengan URL hasil presign sebelum dokumennya dikirim (§17.3).
     */
    photoUrls: z.array(z.string().min(1)).nullish(),
    createdTz: createdTzSchema,
  })
  .superRefine((v, ctx) => {
    /*
     * Ditegakkan DI SINI, bukan hanya di server, sebab payload ini divalidasi SEBELUM masuk
     * antrean: yang lolos ke outbox baru ditemukan cacatnya oleh server, lima percobaan
     * kemudian, jauh dari layar yang bisa memperbaikinya.
     */
    if (v.kind === "WALK_IN" && v.outletId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Penjualan walk-in tidak menempel pada outlet mana pun",
        path: ["outletId"],
      });
    }
    if (v.kind === "OUTLET_VISIT" && !v.outletId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Kunjungan outlet wajib menyebut outlet",
        path: ["outletId"],
      });
    }
  });

/**
 * `POST /activities/{id}/photos` (§7.2) — foto yang diambil SESUDAH check-in. Id activity
 * ada di URL, bukan di body.
 *
 * Daftar kosong DITOLAK: permintaan yang tak membawa foto tak punya arti, dan yang
 * mengirimnya adalah bug klien — bukan sales yang memilih tidak memotret.
 */
export const activityPhotosPayloadSchema = z.object({
  photoUrls: z.array(z.string().min(1)).min(1).max(10),
  caption: z.string().nullish(),
  capturedAt: z.string().nullish(),
});

/**
 * `POST /activities/{id}/cancel` (§7.4, UC-S-08) — membatalkan kunjungan beserta seluruh
 * isinya. Id activity ada di URL, bukan di body.
 *
 * **Alasan WAJIB, dan tidak boleh berisi spasi belaka.** Backend menjaganya dengan
 * `@NotBlank`, jadi alasan kosong akan ditolak 400 — tetapi penolakan itu tiba setelah sales
 * menekan tombol yang menurutnya sudah membatalkan kunjungannya. Menjaganya di sini membuat
 * penolakan terjadi di layar yang masih bisa memperbaikinya.
 *
 * **Tak ada `createdTz`**, satu-satunya mutasi lapangan yang begitu. Zona dokumen menerangkan
 * jam dinding pembuatannya, sedangkan pembatalan tidak menerbitkan dokumen — gerakan stok
 * pembaliknya MEWARISI zona kunjungan yang dibatalkan, dan kunjungan itu sudah membawanya
 * sejak check-in.
 *
 * **Bukan entri outbox.** Boleh-tidaknya sebuah pembatalan bergantung pada keadaan server
 * (kuitansi mana menyentuh tagihan mana, saldo van sudah ditarik siapa), jadi pembatalan yang
 * diantrekan bisa ditolak berjam-jam setelah sales menyangka kunjungannya batal — dan pada
 * saat itu ia sudah check-in ulang.
 */
export const cancelActivityPayloadSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

/**
 * Jawaban `POST /activities/{id}/cancel`. Hanya ketiga field yang berubah; baris kunjungan
 * yang utuh ditarik lewat `GET /activities` seperti biasa.
 */
export const cancelActivityResponseSchema = z.object({
  id: uuidSchema,
  status: z.literal("CANCELED"),
  canceledAt: z.string().min(1),
});

/**
 * `POST /quotations` (§8.1) — stock in slip: konsinyasi atau direct sale.
 *
 * `confirmWithInvoice` menentukan keduanya; barangnya bergerak dengan cara yang sama, yang
 * berbeda hanya terbit-tidaknya tagihan.
 *
 * **`unitPrice` tetap dikirim walau server menghitung ulang** (D4). Ia yang tercetak di slip
 * yang dipegang pemilik toko, jadi slip dan tagihan yang berselisih harus ketahuan saat sales
 * masih berdiri di sana — bukan berminggu-minggu kemudian di layar owner.
 *
 * **Melayani penjualan WALK-IN juga** (26 Agu 2026). Yang membedakannya bukan field di sini
 * melainkan `kind` kunjungan yang ditunjuk `activityId` — server membacanya dari sana, bukan
 * dari klaim klien. Dua akibat yang ditegakkan skema ini: `outletId` kosong, dan
 * `confirmWithInvoice` wajib `true` (barang tak bisa dititipkan kepada pembeli perorangan
 * yang tak akan dikunjungi lagi).
 */
export const createQuotationPayloadSchema = z
  .object({
    id: uuidSchema,
    /**
     * Id invoice yang akan terbit bila `confirmWithInvoice` true — juga dari klien (§3.1a).
     * Tanpa itu, kuitansi atas penjualan yang sama tidak bisa diantrekan offline: ia menunjuk
     * `selectedInvoiceIds`, dan id invoice baru ada setelah server menjawab.
     */
    invoiceId: uuidSchema.nullish(),
    /** WAJIB: slip tanpa kunjungan tak bisa ditelusuri ke kedatangan siapa pun. */
    activityId: uuidSchema,
    /** Kosong pada walk-in — lihat `superRefine` di bawah. */
    outletId: uuidSchema.nullish(),
    tripId: uuidSchema,
    items: z
      .array(
        z.object({
          productId: uuidSchema,
          qty: positiveIntSchema,
          /** Nol SAH (barang promo); yang tak pernah sah adalah minus. */
          unitPrice: rupiahSchema,
        }),
      )
      .min(1),
    confirmWithInvoice: z.boolean(),
    /**
     * Identitas pembeli — **hanya berarti pada walk-in**, tempat ia SATU-SATUNYA identitas
     * yang dipunyai dokumen (V011 §3.7). Pada slip outlet server MENGABAIKANNYA: yang
     * tersimpan adalah potret nama toko dari master, bukan nama yang bisa diketik ulang.
     */
    customerName: z.string().nullish(),
    customerPhone: z.string().nullish(),
    notes: z.string().nullish(),
  /**
   * Foto barang yang diserahkan — OPSIONAL (keputusan pemilik proyek, 24 Agu 2026).
   *
   * Opsional dengan sengaja, berbeda dari foto FOC yang wajib: slip adalah dokumen yang SAH
   * tanpa foto, dan mewajibkannya berarti barang yang benar-benar diserahkan tidak tercatat
   * sama sekali hanya karena kamera perangkat bermasalah — di tempat yang justru paling
   * sering bersinyal buruk.
   *
     * Isinya URI LOKAL saat mengantre; mesin sinkron menukarnya dengan URL hasil presign
     * (`OUTBOX_PHOTO_FIELDS.QUOTATION`) sebelum dokumennya dikirim.
     */
    photoUrls: z.array(z.string()).nullish(),
    createdTz: createdTzSchema,
  })
  .superRefine((v, ctx) => {
    /*
     * Slip TANPA outlet = walk-in, dan walk-in wajib langsung ditagihkan.
     *
     * Ditegakkan di sini walau server menolaknya juga (`WALK_IN_REQUIRES_INVOICE`), sebab
     * payload ini divalidasi SEBELUM masuk antrean: konsinyasi walk-in yang lolos ke outbox
     * baru ditolak lima percobaan kemudian, sesudah barangnya diserahkan dan pembelinya
     * pergi — dan tak ada layar yang bisa memperbaikinya lagi.
     */
    if (!v.outletId && !v.confirmWithInvoice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Penjualan walk-in wajib langsung ditagihkan",
        path: ["confirmWithInvoice"],
      });
    }
  });

/**
 * `POST /balance-stock` (§9.1) — menutup satu slip: menghitung sisa di rak, mengembalikannya
 * ke van, dan menerbitkan tagihan atas yang laku.
 *
 * **Ketiga qty WAJIB ada, termasuk yang nol.** Server memperlakukan produk yang tak dihitung
 * sebagai LAKU — yakni ditagihkan — jadi field yang absen menagih outlet untuk barang yang
 * masih ada di raknya. Nol yang tertulis berarti "sudah dihitung dan memang habis".
 *
 * **Tanpa `createdTz`**, satu-satunya payload mutasi yang begitu, dan itu bukan kelalaian:
 * invoice dan mutasi stok yang lahir dari sini MEWARISI zona slip yang ditutupnya — keduanya
 * bercerita tentang barang yang dititipkan di hari itu, bukan tentang hari perhitungannya.
 */
export const balanceStockPayloadSchema = z.object({
  activityId: uuidSchema,
  quotationId: uuidSchema,
  /**
   * Id invoice yang akan terbit untuk qty yang laku — dari klien, alasan yang SAMA dengan
   * `createQuotationPayloadSchema.invoiceId` (§3.1a).
   *
   * Sempat tidak ada, dan itu lubang yang nyata (22 Agu 2026): balance stock adalah tempat
   * KEDUA invoice lahir, jadi tanpa id dari klien, tagihan hasil balance hanya bisa ditunjuk
   * setelah server menjawab. Akibatnya outlet yang membayar di tempat tak bisa dibuatkan
   * kuitansi selama sales offline — dan sales yang seharian tanpa sinyal harus menagih
   * besok, padahal uangnya sudah di tangan hari ini.
   *
   * `nullish` karena slip DIRECT SALE tidak menerbitkan invoice saat di-balance: invoicenya
   * sudah terbit ketika slip dibuat, dan balance hanya mencatat kembalinya barang (§9.1.2).
   * Klien tetap boleh mengirimnya; server yang memutuskan terbit atau tidak berdasarkan
   * status slipnya, bukan berdasarkan ada-tidaknya field ini.
   */
  invoiceId: uuidSchema.nullish(),
  returnItems: z
    .array(
      z.object({
        productId: uuidSchema,
        qtyGood: z.number().int().nonnegative(),
        qtyObbf: z.number().int().nonnegative(),
        qtySpoiled: z.number().int().nonnegative(),
      }),
    )
    .min(1),
  notes: z.string().nullish(),
  /** Foto bukti perhitungan di rak — OPSIONAL, alasan sama `createQuotationPayloadSchema`. */
  photoUrls: z.array(z.string()).nullish(),
});

/**
 * `POST /receipts` (§8.5) — kuitansi LAPANGAN: sales menagih di dalam sebuah trip.
 *
 * **Skema BERDIRI SENDIRI, bukan `receiptCreateSchema` lama yang dilonggarkan.** Yang lama
 * lahir sebelum jalurnya ada: ia tak punya `id` maupun `createdTz`, dan `tripId`-nya
 * opsional. Ketiganya bukan detail — id dari klien adalah syarat mutlak agar kuitansi bisa
 * dicatat tanpa sinyal (J8), `createdTz` menentukan jam yang tercetak di kuitansi pelanggan,
 * dan `tripId` yang opsional membuat permintaan sales yang kehilangannya diam-diam berubah
 * menjadi kuitansi kantor — uangnya lalu hilang dari rekonsiliasi setoran trip.
 *
 * **`activityId` OPSIONAL, dan itu bukan kelonggaran yang sama** (J12). Sales menagih dari
 * dua pintu: di dalam kunjungan (langkah 5) dan lewat menu pembayaran yang menyapu piutang
 * lama tanpa singgah resmi. Keduanya terjadi di dalam trip; yang absen hanya kunjungannya.
 *
 * **Transfer menuntut `transferRef` DAN minimal satu bukti foto** (D5) — pagar yang tidak
 * dimiliki jalur kantor. Uang lapangan berpindah tangan tanpa saksi lalu ikut rekonsiliasi
 * setoran; nomor referensi saja adalah angka yang diketik sendiri oleh orang yang menerima
 * uangnya.
 *
 * Batas atas nominal (≤ Σ sisa tagihan invoice terpilih) TIDAK dijaga di sini: ia baru
 * diketahui setelah invoicenya dibaca, jadi itu wewenang layar dan server.
 */
export const createReceiptPayloadSchema = z
  .object({
    id: uuidSchema,
    /**
     * Kosong = ditagih di luar kunjungan; terisi = ditagih di dalamnya (J12).
     *
     * WAJIB pada penerimaan WALK-IN (26 Agu 2026): tagihan walk-in tak beroutlet, jadi
     * kunjungannya satu-satunya yang bisa menerangkan uang ini milik penjualan yang mana.
     */
    activityId: uuidSchema.nullish(),
    /** Kosong pada walk-in — lihat `superRefine` di bawah. */
    outletId: uuidSchema.nullish(),
    tripId: uuidSchema,
    /** Server mengalokasikannya FIFO tertua lebih dulu; urutan di sini tidak berarti. */
    selectedInvoiceIds: z.array(uuidSchema).min(1),
    cashAmount: rupiahSchema,
    transferAmount: rupiahSchema,
    transferRef: z.string().nullish(),
    notes: z.string().nullish(),
    /**
     * Berisi URI LOKAL saat mengantre; mesin sinkron menukarnya dengan URL hasil presign
     * sebelum dokumennya dikirim (§17.3). Karena itu BUKAN `z.string().url()` — skema yang
     * menuntut URL di sini akan menolak justru payload yang lahir di daerah tanpa sinyal,
     * yaitu satu-satunya keadaan yang membuat antrean ini ada.
     */
    evidenceUrls: z.array(z.string().min(1)).nullish(),
    createdTz: createdTzSchema,
  })
  .superRefine((v, ctx) => {
    if (v.cashAmount + v.transferAmount <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Total bayar harus lebih besar dari 0",
        path: ["cashAmount"],
      });
    }
    // `trim()` sengaja: kolom terisi spasi lolos `!!v.transferRef` tapi tak merujuk apa pun,
    // dan itu persis bentuk yang lahir dari isian yang tersentuh lalu dikosongkan lagi.
    if (v.transferAmount > 0 && !v.transferRef?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Nomor referensi transfer wajib diisi",
        path: ["transferRef"],
      });
    }
    if (v.transferAmount > 0 && (v.evidenceUrls?.length ?? 0) < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Foto bukti transfer wajib dilampirkan",
        path: ["evidenceUrls"],
      });
    }
    /*
     * Kuitansi tanpa outlet = walk-in, dan walk-in wajib menyebut kunjungannya. Tanpa itu
     * uangnya tak bisa ditautkan ke penjualan mana pun: seluruh tagihan walk-in ber-`outletId`
     * null, jadi tak ada sisi kedua yang bisa mencocokkannya.
     */
    if (!v.outletId && !v.activityId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Penerimaan tanpa outlet wajib menyebut kunjungan walk-in-nya",
        path: ["activityId"],
      });
    }
  });

/**
 * `POST /checkout` (§10.A.1) — langkah TERAKHIR kunjungan, 24 Agu 2026.
 *
 * <b>Ia menutup kunjungan; FOC yang mungkin menyertainya adalah efek sampingnya.</b> Itulah
 * sebabnya `foc` boleh null dan tidak ada `id` di akar payload: checkout tanpa barang gratis
 * tidak melahirkan dokumen apa pun, jadi id di akar akan menjadi field yang pada kebanyakan
 * kiriman tidak menunjuk apa-apa.
 *
 * <b>Baris FOC TANPA harga</b> (keputusan pemilik proyek, 24 Agu 2026). Berbeda dari slip,
 * yang `unitPrice`-nya dikirim lalu dicocokkan server dengan price code (D4). Nilai FOC
 * (`totalValue`) adalah angka INFORMASI yang tak pernah ditagihkan ke siapa pun (§8.4b,
 * §14.1); server menstempelnya dari harga DASAR produk, dan klien tak diberi kesempatan
 * menyimpang sama sekali. Menolak checkout demi angka yang tidak menagih apa-apa berarti
 * menahan kunjungan di lapangan tanpa sebab yang berarti.
 *
 * <b>Field `context` DICABUT 26 Agu 2026</b>, bersama `walkInTripId` dan `walkInReceiptId`.
 * Sejak penjualan walk-in menjadi kunjungan biasa yang dibedakan `activity.kind`, tidak ada
 * lagi konteks yang bisa disebut klien — dan konteks yang tidak menentukan apa pun adalah
 * field yang akan diisi salah suatu hari, lalu membuat checkout kunjungan outlet terbaca
 * sebagai checkout walk-in: barang gratisnya tercatat tanpa outlet, dan kunjungannya tak
 * pernah tertutup. `activityId` karena itu WAJIB.
 */
export const checkoutPayloadSchema = z
  .object({
    /** WAJIB: yang ditutup endpoint ini selalu sebuah kunjungan, walk-in maupun outlet. */
    activityId: uuidSchema,
    recipientName: z.string().nullish(),
    recipientPhone: z.string().nullish(),
    foc: z
      .object({
        /** Id dokumen dari KLIEN (J8) — tanpa itu FOC yang lahir offline tak bisa ditunjuk. */
        id: uuidSchema,
        items: z
          .array(z.object({ productId: uuidSchema, qty: positiveIntSchema }))
          .min(1),
        reason: z.enum(FOC_REASONS),
        notes: z.string().nullish(),
        /**
         * WAJIB minimal 1 begitu ada barang. Isinya URI LOKAL saat mengantre; mesin sinkron
         * menukarnya dengan URL hasil presign (`OUTBOX_PHOTO_FIELDS.CHECKOUT`, jenis `FOC`).
         */
        photoUrls: z.array(z.string()).min(1),
        createdTz: createdTzSchema,
      })
      .nullish(),
  });

/**
 * `POST /swaps` (§11.5) — tukar barang yang SUDAH TERTAGIH, 29 Agu 2026.
 *
 * <b>Dua sumbernya</b>, dan keduanya bertemu di satu titik: barang yang uangnya sudah masuk.
 * Yang pertama retur penjualan langsung; yang kedua KELEBIHAN retur konsinyasi — barang yang
 * di kunjungan lalu tak terlihat di rak lalu terlanjur dihitung laku, dan karena itu ditolak
 * `RETURN_EXCEEDS_QUOTATION` oleh balance stock (J16).
 *
 * <b>Tak ada satu pun angka rupiah di sini</b>, dan itu pernyataan, bukan kekurangan: swap
 * tidak mengubah tagihan apa pun. Menyatukannya dengan jalur uang akan membuat penggantian
 * barang rusak tampak sebagai pengurangan penjualan.
 *
 * <b>Menunjuk slip, bukan tagihan</b> (J20). Yang ditukar selalu barang dari sebuah slip, dan
 * quotation adalah dokumen BARANGNYA; invoice hanya dokumen uangnya. Slipnya BOLEH yang sudah
 * ditutup — justru itu yang paling lazim, sebab barang yang tertagih adalah barang yang
 * perhitungannya sudah selesai.
 */
export const swapPayloadSchema = z.object({
  /** Id dokumen dari KLIEN (J8) — tanpa itu swap yang lahir offline tak bisa ditunjuk. */
  id: uuidSchema,
  activityId: uuidSchema,
  quotationId: uuidSchema,
  notes: z.string().nullish(),
  items: z
    .array(
      z.object({
        productId: uuidSchema,
        qty: positiveIntSchema,
        /**
         * Kondisi barang yang MASUK van; yang keluar selalu `GOOD` (J14) dan karena itu tak
         * punya field sendiri. Yang ditukar adalah produk yang SAMA — 1:1.
         */
        returnedCondition: conditionSchema,
      }),
    )
    .min(1),
  /**
   * <b>WAJIB minimal 1</b> — satu-satunya payload lapangan yang begitu selain FOC berisi
   * barang. Swap tak menyentuh uang sama sekali, jadi tak ada satu pun angka yang bisa
   * membantahnya kelak; fotonya adalah satu-satunya bukti bahwa barangnya memang ada.
   *
   * Isinya URI LOKAL saat mengantre; mesin sinkron menukarnya dengan URL hasil presign
   * (`OUTBOX_PHOTO_FIELDS.SWAP`, jenis `SWAP`).
   */
  photoUrls: z.array(z.string()).min(1),
  /**
   * MEMBAWA zona sendiri, berbeda dari balance stock. Swap tidak menutup dokumen mana pun: ia
   * peristiwa HARI INI, dan movement yang lahir darinya mewarisi zona ini — bukan zona slip
   * yang barangnya bisa saja berasal dari bulan lalu.
   */
  createdTz: createdTzSchema,
});

/** `POST /topup-requests` (§6.3) — permintaan, TIDAK menggerakkan stok apa pun. */
export const createTopupPayloadSchema = z.object({
  tripId: uuidSchema,
  /** USULAN loket, `@Size(max = 200)`; gudang yang menetapkan tujuan sebenarnya. */
  destination: z.string().max(200).nullish(),
  notes: z.string().nullish(),
  /** `@NotEmpty`: permintaan tanpa barang tak punya arti bagi gudang. */
  items: z.array(z.object({ productId: uuidSchema, qty: positiveIntSchema })).min(1),
  createdTz: createdTzSchema,
});

/** `POST /cargo/shipments/{id}/pickup` (§6.2) — id shipment ada di URL, bukan di body. */
export const cargoPickupPayloadSchema = z.object({
  pickedAt: z.string().nullish(),
  notes: z.string().nullish(),
  receivedItems: z
    .array(z.object({ productId: uuidSchema, qty: positiveIntSchema, condition: conditionSchema }))
    .min(1),
  createdTz: createdTzSchema,
});

/**
 * `POST /stock/titips` (§6.4).
 *
 * `titipPlace` dikirim sebagai NAMA + jenis, bukan `titipLocationId`: tempat penitipan
 * tak pernah didaftarkan lebih dulu — server membuat-atau-menemukan lokasi
 * `CARGO_TITIP`-nya dari nama itu. Menuntut id di sini berarti sales harus mendaftarkan
 * warung tempat ia menitip sebelum boleh menitip.
 */
export const createTitipPayloadSchema = z.object({
  tripId: uuidSchema,
  /** Van, atau lokasi transit cargo bila sisa kiriman langsung dititipkan di loket. */
  sourceLocationId: uuidSchema,
  titipPlace: z.object({
    name: z.string().min(1).max(100),
    type: z.enum(TITIP_PLACE_TYPES),
  }),
  titipedAt: z.string().nullish(),
  notes: z.string().nullish(),
  /**
   * Packing list — beberapa baris untuk produk yang SAMA adalah bentuk yang benar
   * (dua kardus), dan pengagregasiannya jadi movement per (produk, kondisi) urusan
   * backend. `id` dibuang: baris ini belum pernah ada di server.
   */
  items: z.array(packingListItemSchema.omit({ id: true })).min(1),
  createdTz: createdTzSchema,
});

/** `POST /stock/titip-pickups` (§6.4) — boleh sebagian. */
export const titipPickupPayloadSchema = z.object({
  titipId: uuidSchema,
  pickedAt: z.string().nullish(),
  notes: z.string().nullish(),
  /**
   * Menunjuk `titipItemId`, BUKAN `productId`: satu produk boleh punya beberapa baris
   * titip (dua kardus di dua tempat berbeda), sehingga produk saja tidak cukup untuk
   * mengetahui baris mana yang berkurang.
   */
  items: z.array(z.object({ titipItemId: uuidSchema, qty: positiveIntSchema })).min(1),
  createdTz: createdTzSchema,
});

// ── Balance stock / retur barang (§9.1a) ─────────────────────────────────────

/**
 * Satu dokumen balance stock seperti yang dibaca layar riwayat.
 *
 * <b>Baris ber-qty `0/0/0` SAH dan wajib lolos</b>: ia pernyataan "produk ini sudah dihitung,
 * ternyata laku habis" — berbeda dari produk yang tak pernah dihitung, dan pembedaan itulah
 * yang menopang aturan "yang tak dihitung ditagihkan penuh".
 */
export const balanceStockDocumentSchema = z.object({
  activityId: uuidSchema,
  quotationId: uuidSchema.nullish(),
  activityStockReturnIds: z.array(uuidSchema),
  notes: z.string().nullish(),
  createdAt: z.string().nullish(),
  createdTz: createdTzSchema,
  returnItems: z.array(
    z.object({
      productId: uuidSchema,
      /** `null` bila produknya sudah dihapus — barisnya tetap dirender. */
      productName: z.string().nullish(),
      qtyGood: z.number().int().nonnegative(),
      qtyObbf: z.number().int().nonnegative(),
      qtySpoiled: z.number().int().nonnegative(),
    }),
  ),
  /** `nullish`, bukan `.default([])`: dokumen yang terbit sebelum 24 Agu 2026 memang tak berfoto. */
  photoUrls: z.array(z.string()).nullish(),
});

// ── FOC / barang gratis (§10.A) ──────────────────────────────────────────────
export const focPhotoSchema = z.object({
  id: uuidSchema,
  photoUrl: z.string(),
});

/**
 * Satu pemberian barang gratis, dibuka 14 Agu 2026 bersama kartu FOC di detail
 * kunjungan (UC-O-18a) dan laporan FOC owner (UC-O-22).
 *
 * `totalValue` adalah nilai INFORMASI (Σ qty × harga saat itu), **bukan pendapatan** —
 * ia tidak pernah masuk hitungan penjualan mana pun. Skema ini tetap memvalidasinya
 * sebagai rupiah integer supaya layar tak perlu menebak satuannya.
 *
 * Dua field yang sengaja `nullish` dan mudah salah diketatkan:
 * - `outletId`/`outletName` — null pada FOC walk-in; pembeli perorangan di depan van
 *   memang tak punya outlet, dan DDL-nya MEMAKSA null (`foc_walk_in_or_outlet`).
 * - `activityId` — null hanya untuk baris warisan; sejak walk-in pun berupa activity,
 *   setiap FOC baru lahir dari sebuah kunjungan.
 */
export const focTransactionSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  activityId: uuidSchema.nullish(),
  outletId: uuidSchema.nullish(),
  outletName: z.string().nullish(),
  tripId: uuidSchema,
  isWalkIn: z.boolean(),
  recipientName: z.string().nullish(),
  reason: z.enum(FOC_REASONS),
  totalValue: rupiahSchema,
  notes: z.string().nullish(),
  items: z.array(lineItemSchema),
  photos: z.array(focPhotoSchema),
  givenAt: z.string(),
  givenByUserId: uuidSchema,
  givenByUserName: z.string().nullish(),
  createdTz: createdTzSchema,
});

/**
 * Rekap laporan FOC. `partialRecord`, BUKAN `record` — alasannya sama persis dengan
 * `expenseListSummarySchema.byCategory`: di Zod 4 `z.record` berkunci enum bersifat
 * EKSAUSTIF, sehingga periode yang tak punya satu pun `COMPLAINT_COMPENSATION` (yakni
 * hampir semua periode) akan ditolak. Kuncinya tetap terbatas pada katalog, jadi alasan
 * karangan tetap gagal validasi.
 */
export const focListSummarySchema = z.object({
  totalValue: rupiahSchema,
  totalTransactions: z.number().int().nonnegative(),
  /**
   * Nilainya **RUPIAH**, bukan cacah transaksi (API_CONTRACT §10.A.2). Keduanya sama-sama
   * bilangan bulat, jadi salah tafsir di sini tidak pernah gagal validasi — ia cuma
   * memajang "12" di tempat yang seharusnya berbunyi "Rp 200.000".
   */
  byReason: z.partialRecord(z.enum(FOC_REASONS), rupiahSchema),
});

/** Amplop `GET /foc-transactions`: daftar + rekapnya berdampingan. */
export const focListSchema = z.object({
  content: pageResponseSchema(focTransactionSchema),
  summary: focListSummarySchema,
});

/**
 * Jawaban `POST /checkout` (§10.A.1, 24 Agu 2026).
 *
 * <b>Yang dijawab adalah KEADAAN kunjungan, bukan dokumen.</b> `foc` null pada checkout yang
 * tidak memberikan apa pun — bentuk yang paling lazim — dan itu bukan kegagalan: kunjungan
 * tetap tertutup.
 *
 * <b>`context` DIGANTI `activityKind` (26 Agu 2026).</b> Bedanya bukan penamaan: yang dulu
 * dikirim balik adalah apa yang DIKATAKAN pemanggil, yang sekarang adalah apa yang
 * benar-benar tercatat di kunjungannya — dan hanya yang kedua yang bisa dipercaya layar untuk
 * memutuskan kalimat apa yang dipajangnya. Ketiganya kini SELALU terisi: sejak walk-in punya
 * kunjungannya sendiri, tidak ada lagi checkout yang tak menutup apa pun.
 */
export const checkoutResultSchema = z.object({
  activityId: uuidSchema,
  activityKind: z.enum(ACTIVITY_KINDS),
  activityStatus: z.enum(ACTIVITY_STATUSES),
  foc: focTransactionSchema.nullish(),
});

// ── Kuitansi / penerimaan pembayaran (§8.5) ──────────────────────────────────
/**
 * Satu baris alokasi: kuitansi ini menutup invoice mana, sebesar berapa.
 *
 * `invoiceStatus` adalah status invoice SETELAH alokasi ini diperhitungkan — dikirim
 * supaya layar tak perlu memanggil `/invoices` lagi hanya untuk tahu apakah pembayaran
 * itu melunasi atau menyisakan.
 */
export const receiptAllocationSchema = z.object({
  invoiceId: uuidSchema,
  invoiceDocNo: z.string().optional(),
  allocatedAmount: rupiahSchema,
  invoiceStatus: z.enum(INVOICE_STATUSES).optional(),
});

/**
 * `GET /receipts` (§8.5), dibuka 14 Agu 2026 — sebelumnya `sales.receipts` sama sekali
 * tak punya endpoint baca, sehingga status LUNAS sebuah invoice tak bisa ditelusuri ke
 * kuitansi mana pun.
 *
 * **`allocations` boleh berisi LEBIH DARI SATU baris**, dan itu bentuk yang benar, bukan
 * kelainan: sales menagih sekali di outlet yang punya beberapa tagihan berjalan, lalu
 * uangnya dibagi ke invoice tertua lebih dulu. Layar yang hanya merender baris pertama
 * akan menyembunyikan ke mana sisa uangnya pergi.
 *
 * **`status = VOID` TIDAK dibuang dari daftar.** Ini uang: jejak bahwa sebuah penerimaan
 * pernah dicatat lalu dibatalkan justru bagian yang harus bertahan. Yang wajib
 * mengabaikannya adalah PERHITUNGAN uang, bukan daftarnya — dan itu urusan backend.
 */
export const receiptSchema = z.object({
  id: uuidSchema,
  docNo: z.string(),
  outletId: uuidSchema.nullish(),
  outletName: z.string().nullish(),
  /**
   * `null` pada kuitansi KANTOR (`POST /receipts/office`, 15 Agu 2026): pembayaran outlet
   * yang masuk langsung ke rekening owner dicatat justru KETIKA tak ada trip. Skema yang
   * masih menuntutnya akan menolak seluruh kuitansi kantor di boundary — dan gejalanya
   * bukan satu field kosong, melainkan layar gagal-muat yang menuduh backend melanggar
   * kontrak.
   */
  tripId: uuidSchema.nullish(),
  /**
   * Kunjungan tempat uang ini diserahkan (J12, 24 Agu 2026) — `null` bila ditagih di luar
   * kunjungan. `nullish`, bukan wajib: kuitansi yang terbit sebelum kolomnya ada tidak
   * membawanya sama sekali, dan menolaknya berarti daftar kuitansi lama gagal dimuat.
   */
  activityId: uuidSchema.nullish(),
  isWalkIn: z.boolean(),
  totalAmount: rupiahSchema,
  cashAmount: rupiahSchema,
  transferAmount: rupiahSchema,
  /** Wajib ada di DDL begitu `transferAmount > 0`; null pada kuitansi tunai murni. */
  transferRef: z.string().nullish(),
  notes: z.string().nullish(),
  receivedAt: z.string(),
  receivedByUserId: uuidSchema,
  receivedByUserName: z.string().nullish(),
  status: z.enum(RECEIPT_STATUSES),
  voidedAt: z.string().nullish(),
  voidedByUserName: z.string().nullish(),
  voidReason: z.string().nullish(),
  allocations: z.array(receiptAllocationSchema),
  evidenceUrls: z.array(z.string()).optional(),
  createdTz: createdTzSchema,
});

/**
 * `GET /system-settings` (UC-O-25). Skema per BARIS; daftarnya
 * {@link systemSettingsSchema}.
 *
 * Tiga hal yang membentuknya:
 *
 * 1. **`value` selalu string**, apa pun `valueType`-nya. Backend menyimpannya TEXT dan
 *    mengirimkannya TEXT, dua arah — skema yang mencoba menyempitkannya jadi
 *    `number | boolean | string` akan menolak `"30"` yang justru bentuk yang benar.
 * 2. **`enumOptions` wajib ada**, larik kosong untuk tipe non-ENUM. `optional()` akan
 *    membuat layar menulis `?? []` di setiap pemakaian, dan yang lupa menuliskannya
 *    jatuh pada satu-satunya baris yang benar-benar punya pilihan.
 * 3. **`editable` wajib**: ia yang menentukan sebuah isian dirender mati. Field gating
 *    yang boleh hilang akan terbaca sebagai `undefined` → falsy → seluruh form mati,
 *    dan penyebabnya tak terlihat di layar mana pun.
 */
export const systemSettingSchema = z.object({
  key: z.string().min(1),
  value: z.string(),
  valueType: z.enum(SETTING_VALUE_TYPES),
  enumOptions: z.array(z.string()),
  // `nullable()`, bukan `nullish()`: field-nya selalu ADA di respons (record Java
  // mengirimkannya walau null), dan membolehkannya hilang berarti skema ini berhenti
  // menangkap perubahan bentuk yang justru ingin ditangkapnya.
  description: z.string().nullable(),
  category: z.enum(SETTING_CATEGORIES),
  editable: z.boolean(),
  updatedAt: isoDate,
});

export const systemSettingsSchema = z.array(systemSettingSchema);

// ── Report export (UC-O-26, §19) ─────────────────────────────────────────────
/**
 * Saringan sebuah job ekspor, di luar periodenya.
 *
 * **Sengaja TIDAK passthrough.** Saringan yang lahir kelak wajib mendaftarkan dirinya
 * di sini, sebab skema inilah satu-satunya tempat yang memberitahu layar bahwa ada
 * saringan baru untuk ditawarkan; kunci asing yang lolos diam-diam menjadi saringan
 * yang aktif di server tapi tak pernah bisa dilihat maupun diubah owner.
 *
 * Seluruh kuncinya `.nullish()`: tiap jenis laporan hanya memakai sebagian, dan yang
 * tak dipakai dikirim `null`.
 */
export const reportExportFiltersSchema = z
  .object({
    outletId: uuidSchema.nullish(),
    salesUserId: uuidSchema.nullish(),
    productId: uuidSchema.nullish(),
    categoryId: uuidSchema.nullish(),
    locationId: uuidSchema.nullish(),
    movementType: z.enum(MOVEMENT_TYPES).nullish(),
    focReason: z.enum(FOC_REASONS).nullish(),
    invoiceStatuses: z.array(invoiceStatusSchema).nullish(),
  })
  .strict();

/**
 * Satu job ekspor (`POST`/`GET /report-exports`). Yang dikembalikan endpoint pembuat
 * adalah JOB ini, bukan berkasnya — perakitannya berjalan di latar.
 *
 * Tiga hal yang membuat skema ini sengaja LONGGAR di tempat yang tak biasa:
 *
 * 1. **Seluruh field berkas `.nullable()`** — job yang baru lahir belum punya satu pun
 *    di antaranya. Skema yang menuntutnya non-null menolak baris tepat setelah owner
 *    menekan Export, dan yang jatuh bukan satu baris melainkan seluruh layar riwayat.
 * 2. **`rowCount` `nonnegative()`, BUKAN `positiveIntSchema`** — nol adalah hasil yang
 *    SAH (periode kosong, E1): berkasnya tetap dibuat dan berisi keterangan bahwa
 *    periodenya kosong, sebab berkas kosong tanpa keterangan tak bisa dibedakan dari
 *    kegagalan.
 * 3. **`downloadable` WAJIB HADIR** dan dihitung server. Berkas yang sudah disapu
 *    cleanup tetap berstatus `SUCCEEDED`, jadi layar yang menyimpulkannya sendiri dari
 *    `status` akan menawarkan tombol unduh untuk berkas yang tidak ada lagi.
 */
export const reportExportSchema = z.object({
  id: uuidSchema,
  reportType: z.enum(REPORT_TYPES),
  format: z.enum(REPORT_FORMATS),
  status: z.enum(REPORT_EXPORT_STATUSES),
  dateFrom: isoDate,
  dateTo: isoDate,
  filters: reportExportFiltersSchema,
  rowCount: z.number().int().nonnegative().nullable(),
  fileName: z.string().nullable(),
  fileSizeBytes: z.number().int().nonnegative().nullable(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  downloadable: z.boolean(),
  startedAt: isoDate.nullable(),
  finishedAt: isoDate.nullable(),
  expiresAt: isoDate.nullable(),
  createdAt: isoDate,
});

export const reportExportPageSchema = pageResponseSchema(reportExportSchema);

// ── Audit log (§20, UC-O-24) ─────────────────────────────────────────────────

/**
 * `entityType` sengaja `z.string()`, BUKAN enum atas `AUDIT_ENTITY_TYPES`.
 *
 * Katalog itu ada untuk melabeli dan mengisi dropdown, bukan untuk memvalidasi: penulis
 * baris audit bisa lahir di backend kapan saja, dan skema boundary yang mengunci daftar
 * tabelnya akan menjatuhkan SELURUH layar pada entitas berikutnya — kegagalan yang muncul
 * di produksi, bukan saat kompilasi. `action` justru boleh dikunci: katalognya ditegakkan
 * CHECK constraint V014, jadi nilai lain memang mustahil sampai ke sini.
 */
export const auditLogSchema = z.object({
  id: uuidSchema,
  createdAt: isoDate,
  userId: uuidSchema.nullable(),
  userName: z.string().nullable(),
  action: z.enum(AUDIT_ACTIONS),
  entityType: z.string(),
  entityId: uuidSchema,
  summary: z.string().nullable(),
});

/**
 * `before`/`after` divalidasi sebagai objek bebas, bukan bentuk tertentu: satu tabel
 * menampung potret dari lima entitas yang bentuknya memang berbeda-beda, dan baris yang
 * ditulis dialek lama harus tetap bisa dibuka setahun kemudian.
 */
const auditSnapshotSchema = z.record(z.string(), z.unknown()).nullable();

export const auditLogDetailSchema = auditLogSchema.extend({
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  before: auditSnapshotSchema,
  after: auditSnapshotSchema,
});

export const auditRetentionSchema = z.object({
  retentionMonths: positiveIntSchema,
  oldestRetainedAt: isoDate,
});

/** Amplop `{ content, metadata, retention }` — retensi ikut di setiap balasan (E1). */
export const auditLogPageSchema = pageResponseSchema(auditLogSchema).extend({
  retention: auditRetentionSchema,
});
