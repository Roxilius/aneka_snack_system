/**
 * Entitas domain BASE Aneka Snack — MENGIKUTI DTO backend (API_CONTRACT §2–14),
 * termasuk field denormalisasi/agregat yang dikomputasi server (mis. `categoryName`,
 * `outstandingAmount`). App mem-`Pick`/proyeksi + menambah view/form sendiri; JANGAN
 * re-deklarasi entity di app. Mobile menambah field device-local (clientId/synced/…) di
 * lapisan db, bukan di sini.
 */
import type { IanaTimeZone, ISODate, ISODateString, Rupiah, UUID } from "./primitives";
import type {
  ActivityKind,
  ActivityServiceType,
  ActivityStatus,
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
  QuotationStatus,
  ReceiptStatus,
  RefundMethod,
  RefundStatus,
  RoleName,
  StockCondition,
  StockLocationType,
  TitipPlaceType,
  TitipStatus,
  TopupStatus,
  TrendDirection,
  TripStatus,
} from "./enums";

// ─── Auth & RBAC ────────────────────────────────────────────────────────────
export interface Permission {
  id: UUID;
  resource: string;
  action: string;
  description?: string;
}

export interface Role {
  id?: UUID;
  name: RoleName | string;
  description?: string;
  /** Efektif permission. Tiap respons HOMOGEN: auth (login/`/auth/me`, §2.1/§2.3) → array
   *  string `resource:action`; `/roles` & `/permissions` (§4.2) → array objek Permission. */
  permissions: string[] | Permission[];
}

export interface User {
  id: UUID;
  email: string;
  fullName: string;
  phone?: string | null;
  role: Role;
  isActive?: boolean;
  lastLoginAt?: ISODateString | null;
  createdAt?: ISODateString;
}

/** Body login MOBILE (§2.1). WEB tak menerima token (cookie opaque). */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  accessExpiresIn: number;
  refreshExpiresIn: number;
}

export interface LoginResult extends Partial<AuthTokens> {
  user: User;
}

// ─── Master Data ────────────────────────────────────────────────────────────
export interface Category {
  id: UUID;
  name: string;
  /** Awalan kode SKU otomatis, mis. "KRP" → KRP-0019 (§4.3). */
  skuPrefix: string;
  description?: string | null;
  createdAt?: ISODateString;
}

export interface Product {
  id: UUID;
  sku: string;
  name: string;
  categoryId: UUID;
  categoryName?: string;
  basePrice: Rupiah;
  unit: string;
  lowStockThreshold: number;
  isActive: boolean;
  description?: string | null;
}

/**
 * Provinsi — data referensi baca-saja, di-seed migrasi V002 (38 provinsi).
 *
 * Ada sebagai master sejak `outlets.province` berhenti jadi teks bebas: filter daftar
 * outlet membandingkan provinsi PERSIS, jadi satu huruf beda pada input sales
 * menghasilkan daftar kosong yang terbaca sebagai "tidak ada outlet".
 */
export interface Province {
  id: UUID;
  /** Kode wilayah BPS, mis. "11" = Aceh. */
  code: string;
  name: string;
}

export interface Outlet {
  id: UUID;
  /**
   * NULLABLE secara desain: `outlets.code VARCHAR(20) UNIQUE` tanpa NOT NULL —
   * owner boleh memberi kode sendiri, dan outlet hasil pendaftaran sales belum punya.
   */
  code?: string | null;
  name: string;
  address: string;
  city: string;
  provinceId: UUID;
  /** Hasil join — sama seperti `Product.categoryName`. Daftar & panel menampilkannya. */
  provinceName?: string;
  /**
   * Daftar harga yang dipakai outlet ini (§4.6). NULL/absen = SELURUH produk memakai
   * `product.basePrice`; outlet buatan sales lahir begitu, owner menetapkannya belakangan.
   */
  priceCodeId?: UUID | null;
  /** Hasil join, pola yang sama dengan `provinceName`. */
  priceCodeName?: string | null;
  contactPerson?: string | null;
  contactPhone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  status: OutletStatus;
  createdAt?: ISODateString;
  approvedAt?: ISODateString | null;
  approvalNotes?: string | null;
}

/**
 * Daftar harga BERNAMA, mis. "A · Harga Grosir" (§4.6, FR-PRICE-01).
 *
 * Menggantikan harga per pasangan (outlet, produk): harga di lapangan ditetapkan per
 * GOLONGAN pelanggan (grosir/eceran), bukan per toko. Outlet di-assign ke SATU code
 * lewat `Outlet.priceCodeId`.
 *
 * `itemCount`/`outletCount` dikomputasi backend (conventions.md §1) — daftar di layar
 * hanya memuat satu halaman, dan outlet yang memakai sebuah code tak pernah ikut dikirim.
 */
export interface PriceCode {
  id: UUID;
  /** Kode pendek yang dipakai owner menyebut daftar ini, mis. "A". Unik antar baris aktif. */
  code: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  /** Berapa produk punya harga khusus di sini. Sisanya memakai `product.basePrice`. */
  itemCount: number;
  /** Berapa outlet memakai code ini. 0 = satu-satunya yang aman dihapus. */
  outletCount: number;
  createdAt?: ISODateString;
  /**
   * Hanya terisi pada `GET /price-codes/{id}`; pada daftar backend mengirimnya
   * sebagai `null` (Jackson menyerialkan komponen record yang null) — karena itu
   * `| null`, bukan sekadar opsional.
   */
  items?: PriceCodeItem[] | null;
}

/**
 * Satu harga produk di dalam sebuah price code (§4.6).
 *
 * Isi price code SENGAJA boleh sebagian — produk tanpa baris di sini memakai
 * `product.basePrice`. TANPA dimensi waktu: penjadwalan & riwayat harga di luar
 * cakupan, dan invoice lama sudah menyimpan harganya sendiri.
 *
 * Identitas price code ikut dibawa meski di dalam `PriceCode.items` ia mengulang
 * induknya: bentuk yang sama juga dipakai `GET /price-codes/items?productId=`, tempat
 * pertanyaannya terbalik — "produk ini muncul di code mana saja, berapa".
 */
export interface PriceCodeItem {
  priceCodeId: UUID;
  priceCodeCode: string;
  priceCodeName: string;
  productId: UUID;
  productSku: string;
  productName: string;
  price: Rupiah;
}

export interface RouteOutlet {
  outletId: UUID;
  /** Hasil join; `null` bila outletnya sudah dihapus — urutannya tetap ada. */
  outletName?: string | null;
  sequenceOrder: number;
}

export interface Route {
  id: UUID;
  name: string;
  description?: string | null;
  /** Berapa outlet ada di susunan kunjungan ini. Agregat BE, bukan `outlets.length`. */
  outletCount: number;
  /**
   * Berapa trip BERJALAN (`PLANNED`/`IN_PROGRESS`) memakai rute ini. 0 = satu-satunya
   * rute yang aman dihapus — himpunannya persis sama dengan yang ditolak guard hapus
   * di backend, supaya baris bertulis "belum dipakai" tidak gagal dihapus.
   */
  tripCount: number;
  outlets: RouteOutlet[];
}

// ─── Dokumen (lintas modul) ─────────────────────────────────────────────────
/**
 * Zona (id IANA) tempat sebuah dokumen DIBUAT, mis. `"Asia/Makassar"`.
 *
 * Kolom waktu di sebelahnya tetap UTC; ini cara menampilkannya ulang memakai jam
 * dinding pembuatnya — `formatDateTime(doc.issuedAt, doc.createdTz)`. Tanpa itu
 * dokumen dari WITA/WIT tampil 1-2 jam meleset dari struk yang dicetak perangkat
 * yang sama, dan menjelang tengah malam bahkan jatuh di TANGGAL yang salah.
 *
 * Diwarisi SEMUA entitas dokumen (stock, trip, sales) — bukan milik satu modul.
 * Master data (produk, outlet, pengguna) TIDAK memilikinya: waktunya bukan
 * "kejadian di lapangan" dan tetap tampil WIB.
 *
 * Selalu terisi (kolomnya NOT NULL di backend), jadi bukan opsional.
 */
export interface DocumentTimeZone {
  createdTz: IanaTimeZone;
}

// ─── Stock & Production ─────────────────────────────────────────────────────
export interface StockLocation {
  id: UUID;
  name: string;
  type: StockLocationType;
}

export interface ProductionBatch extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  productId: UUID;
  qty: number;
  batchCode?: string;
  productionDate?: ISODate;
  expiryDate?: ISODate | null;
  createdAt?: ISODateString;
}

export interface StockMovement extends DocumentTimeZone {
  id: UUID;
  /**
   * Nomor dokumen sumber (`PB-0726-000009`, `OP-0726-000004`, …), didenormalisasi
   * backend saat movement dibuat.
   *
   * OPSIONAL karena movement MANUAL memang tidak punya dokumen penyebab — layar
   * menampilkan label jenisnya sebagai gantinya, bukan sel kosong.
   */
  docNo?: string | null;
  productId: UUID;
  fromLocationId?: UUID | null;
  toLocationId?: UUID | null;
  qty: number;
  condition: StockCondition;
  movementType: MovementType;
  refType: MovementRefType;
  refId?: UUID | null;
  notes?: string | null;
  createdAt: ISODateString;
}

export interface StockBalance {
  productId: UUID;
  productName?: string;
  locationId: UUID;
  locationName?: string;
  locationType?: StockLocationType;
  condition: StockCondition;
  qty: number;
  lastMovementAt?: ISODateString;
}

/** Ringkasan saldo satu produk lintas lokasi (§5.3). Agregatnya dihitung backend. */
export interface StockSummary {
  productId: UUID;
  /** GOOD + OBBF. OBBF masih layak jual (PRD §206). */
  sellableQty: number;
  spoiledQty: number;
  locationCount: number;
}

export interface StockOpnameItem {
  productId: UUID;
  condition: StockCondition;
  systemQty: number;
  actualQty: number;
  discrepancy: number;
}

export interface StockOpname extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  locationId: UUID;
  opnameDate: ISODate;
  tripId?: UUID | null;
  status: OpnameStatus;
  notes?: string | null;
  items: StockOpnameItem[];
}

// ─── Trip & Cargo ───────────────────────────────────────────────────────────
export interface Trip extends DocumentTimeZone {
  id: UUID;
  routeId: UUID;
  salesUserId: UUID;
  vanLocationId?: UUID;
  status: TripStatus;
  plannedStartDate: ISODate;
  plannedEndDate?: ISODate;
  notes?: string | null;
}

export interface PackingListItem {
  packageLabel?: string;
  packageType: PackageType;
  productId: UUID;
  condition: StockCondition;
  qty: number;
  weightKg?: number;
}

export interface TripClosure extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  tripId: UUID;
  totalSales: Rupiah;
  totalCashCollected: Rupiah;
  totalTransferCollected: Rupiah;
  totalOutstandingReceivable: Rupiah;
  totalExpense: Rupiah;
  cashDeposited: Rupiah;
  closedAt: ISODateString;
}

export interface CargoShipment extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  tripId: UUID;
  topupRequestId?: UUID | null;
  expedition?: string;
  trackingNo?: string;
  destinationCity?: string;
  destinationLoket?: string;
  estimatedArrivalAt?: ISODateString;
  totalWeightKg?: number;
  status: CargoStatus;
  items: PackingListItem[];
}

export interface TopupRequestItem {
  productId: UUID;
  qty: number;
}

export interface TopupRequest {
  id: UUID;
  tripId: UUID;
  destination?: string;
  status: TopupStatus;
  notes?: string | null;
  items: TopupRequestItem[];
}

export interface StockTitipItem {
  id?: UUID;
  productId: UUID;
  condition: StockCondition;
  qty: number;
  pickedQty?: number;
  packageLabel?: string;
  packageType?: PackageType;
  weightKg?: number;
}

export interface StockTitip {
  id: UUID;
  tripId: UUID;
  titipLocationId: UUID;
  titipPlace?: { name: string; type: TitipPlaceType };
  status: TitipStatus;
  notes?: string | null;
  items: StockTitipItem[];
}

// ─── Activity ───────────────────────────────────────────────────────────────
export interface ActivityPhoto {
  id: UUID;
  photoUrl: string;
  capturedAt?: ISODateString;
  caption?: string | null;
}

export interface Activity extends DocumentTimeZone {
  id: UUID;
  tripId: UUID;
  /**
   * Membedakan kunjungan outlet dari penjualan walk-in. Keduanya activity supaya owner
   * punya SATU lini masa per trip; sebelumnya walk-in tak punya activity sama sekali dan
   * hanya tersirat dari dokumen ber-`isWalkIn`.
   */
  kind: ActivityKind;
  /**
   * Hasil kunjungan. `CLOSED` berarti sales mendatangi outlet tapi tertutup — kunjungan
   * yang SAH, bukan kesalahan, jadi ia `COMPLETED` dan bukan `CANCELED`. Satu outlet bisa
   * punya beberapa activity per trip (tutup saat pergi, buka saat pulang), sehingga
   * "berapa outlet dikunjungi" dihitung dari outlet BERBEDA yang punya activity
   * `NORMAL` + `COMPLETED` — bukan dari jumlah activity.
   */
  serviceType: ActivityServiceType;
  /** `null` bila `kind === "WALK_IN"` — pembeli perorangan di depan van tak punya outlet. */
  outletId?: UUID | null;
  /** Hasil pelabelan lintas modul lewat `OutletClient` — FK-nya UUID polos. */
  outletName?: string | null;
  salesUserId: UUID;
  /** Hasil pelabelan lewat `UserClient`; `null` bila usernya tak lagi ditemukan. */
  salesUserName?: string | null;
  status: ActivityStatus;
  checkInAt: ISODateString;
  checkInLat?: number | null;
  checkInLng?: number | null;
  completedAt?: ISODateString | null;
  canceledAt?: ISODateString | null;
  cancelReason?: string | null;
  notes?: string | null;
  /**
   * Foto bukti kunjungan. Ikut di respons daftar — bukan endpoint terpisah — karena
   * foto ADALAH inti buktinya: kunjungan berfoto dan tanpa foto adalah dua hal berbeda
   * bagi owner yang memeriksa kerja sales, dan memanggil per baris berarti N+1.
   */
  photos?: ActivityPhoto[] | null;
}

/**
 * Ringkasan penjualan satu outlet dalam N hari terakhir (§8) — sumber KPI
 * "Penjualan 30 hari".
 *
 * Datang dari endpointnya sendiri, bukan dijumlahkan dari daftar invoice di layar:
 * daftar itu hanya memuat satu halaman, jadi totalnya akan berhenti di beberapa baris
 * teratas sementara angkanya dipajang seolah total sebenarnya (conventions.md §1).
 * `days` ikut dikembalikan supaya layar menuliskan periode yang BENAR-BENAR dihitung
 * server, bukan yang diasumsikannya sendiri.
 */
export interface SalesSummary {
  totalAmount: Rupiah;
  invoiceCount: number;
  days: number;
}

// ─── Sales: Quotation, Invoice, Receipt ─────────────────────────────────────
export interface LineItem {
  productId: UUID;
  /** `null` bila produknya sudah dihapus — barisnya tetap ada. */
  productName?: string | null;
  qty: number;
  unitPrice: Rupiah;
  subtotal?: Rupiah;
}

export interface Quotation extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  outletId?: UUID;
  tripId?: UUID;
  activityId?: UUID | null;
  status: QuotationStatus;
  isReturned?: boolean;
  isWalkIn?: boolean;
  subtotal: Rupiah;
  items?: LineItem[];
  invoice?: Invoice | null;
}

export interface Invoice extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  /**
   * Trip yang melahirkan invoice ini. WAJIB (`invoices.trip_id` NOT NULL), dan itu
   * yang membuatnya berguna: invoice walk-in tidak punya outlet, sehingga trip adalah
   * satu-satunya lingkup yang bisa membacanya kembali (`GET /invoices?tripId=`).
   */
  tripId: UUID;
  /** `null` pada walk-in (tanpa outlet). */
  outletId?: UUID | null;
  /** Hasil pelabelan `OutletClient`; `null` bila outletnya sudah dihapus. */
  outletName?: string | null;
  totalAmount: Rupiah;
  paidAmount?: Rupiah;
  /** Sisa tagihan — dihitung BACKEND, bukan `totalAmount - paidAmount` di layar. */
  outstandingAmount?: Rupiah;
  status: InvoiceStatus;
  issuedAt?: ISODateString | null;
  /** `null` = tunai/walk-in, tanpa tempo. */
  dueDate?: ISODate | null;
  items?: LineItem[] | null;
}

export interface ReceiptAllocation {
  invoiceId: UUID;
  invoiceDocNo?: string;
  allocatedAmount: Rupiah;
  invoiceStatus?: InvoiceStatus;
}

export interface Receipt extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  outletId?: UUID;
  tripId?: UUID;
  totalAmount: Rupiah;
  cashAmount: Rupiah;
  transferAmount: Rupiah;
  transferRef?: string | null;
  receivedAt: ISODateString;
  evidenceUrls?: string[];
  allocations: ReceiptAllocation[];
  /**
   * `VOID` = penerimaan yang salah dicatat lalu dibatalkan owner (`receipt:void`).
   * Barisnya tetap ada; yang wajib mengabaikannya adalah perhitungan uang, bukan daftar.
   */
  status: ReceiptStatus;
  voidedAt?: ISODateString | null;
  voidedByUserName?: string | null;
  voidReason?: string | null;
}

/** Response 1-klik walk-in sale (§10.1). */
export interface WalkInSaleResult {
  quotation: Quotation;
  invoice: Invoice;
  receipt: Receipt;
}

// ─── Checkout + FOC ─────────────────────────────────────────────────────────
export interface FocPhoto {
  id: UUID;
  photoUrl: string;
}

export interface FocTransaction extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  reason: FocReason;
  totalValue: Rupiah;
  notes?: string | null;
  items: LineItem[];
  photos: FocPhoto[];
  givenAt: ISODateString;
}

export interface CheckoutResult {
  context: "ACTIVITY" | "WALK_IN";
  activityId?: UUID | null;
  activityStatus?: ActivityStatus;
  foc: FocTransaction | null;
}

// ─── Refund & Swap ──────────────────────────────────────────────────────────
export interface RefundItem {
  productId: UUID;
  qty: number;
  unitPrice: Rupiah;
  condition: StockCondition;
}

export interface Refund extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  invoiceId: UUID;
  tripId?: UUID;
  refundMethod: RefundMethod;
  status: RefundStatus;
  totalAmount: Rupiah;
  reason?: string;
  approvedAt?: ISODateString | null;
  items?: RefundItem[];
}

export interface SwapItem {
  productId: UUID;
  qty: number;
  returnedCondition: StockCondition;
}

export interface Swap {
  id: UUID;
  invoiceId: UUID;
  outletId?: UUID;
  tripId?: UUID;
  activityId?: UUID;
  notes?: string | null;
  items: SwapItem[];
}

// ─── Expense ────────────────────────────────────────────────────────────────
export interface Expense extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  tripId: UUID;
  category: ExpenseCategory;
  amount: Rupiah;
  photoUrl?: string | null;
  spentAt: ISODateString;
  notes?: string | null;
}

// ─── Receivable & Credit ────────────────────────────────────────────────────
export interface Receivable {
  outletId: UUID;
  outletName?: string;
  outstandingInvoiceCount: number;
  outstandingAmount: Rupiah;
  creditBalance: Rupiah;
  netReceivable: Rupiah;
  oldestDueDate?: ISODate | null;
  /**
   * `PAID` IKUT: outlet yang lunas — dan outlet yang belum pernah bertransaksi —
   * memang membalas status itu. Daftar lama tanpa `PAID` membuat setiap outlet sehat
   * gagal validasi kontrak.
   */
  status: "PENDING" | "PARTIAL" | "OVERDUE" | "PAID";
}

export interface CustomerCreditBalance {
  outletId: UUID;
  balance: Rupiah;
  lastUpdatedAt?: ISODateString;
}

// ─── Dashboard & Forecast ───────────────────────────────────────────────────
export interface TopProduct {
  productId: UUID;
  productName: string;
  totalQty: number;
  totalRevenue: Rupiah;
}

export interface SalesTrendPoint {
  date: ISODate;
  amount: Rupiah;
}

/**
 * Pembanding penjualan terhadap periode sebelumnya (§14.1).
 *
 * SEMUA angka di sini dikomputasi backend — frontend hanya memformat dan
 * menampilkan. Selisih & persen sengaja TIDAK dihitung ulang di FE (conventions
 * §1: angka agregat selalu datang dari backend), supaya angka di layar tidak
 * pernah berbeda dari angka di laporan.
 */
export interface SalesComparison {
  previousTotalSales: Rupiah;
  /** Selisih terhadap periode sebelumnya. BOLEH negatif — bukan `Rupiah` yang selalu ≥ 0. */
  deltaAmount: number;
  /** Persen perubahan, sudah dibulatkan backend. BOLEH negatif. */
  deltaPercent: number;
  direction: TrendDirection;
}

export interface OwnerDashboard {
  totalSales: Rupiah;
  /** Opsional: FE tetap jalan selama backend belum mengirimkannya. */
  salesComparison?: SalesComparison | null;
  totalReceivables: Rupiah;
  totalCashOnHand: Rupiah;
  activeTrips: number;
  topProducts: TopProduct[];
  salesTrend: SalesTrendPoint[];
  lowStockCount: number;
  lowStockItems: { productId: UUID; name: string; qty: number; threshold: number }[];
  /** `createdTz` ikut karena kartunya memajang JAM `issuedAt`, bukan cuma tanggal. */
  recentOrders: ({ id: UUID; docNo: string; outletName: string; totalAmount: Rupiah; issuedAt: ISODateString } & DocumentTimeZone)[];
}

/**
 * Dashboard gudang (§14.2).
 *
 * `recentMovements` SENGAJA bukan `StockMovement[]`: backend mengirim bentuk yang lebih
 * ramping di sini (tanpa lokasi asal/tujuan, kondisi, catatan, atau pembuatnya). Tipe ini
 * BASE yang mengikuti DTO backend — menyebutnya `StockMovement` membuat layar mengira
 * punya field yang tidak pernah datang, dan kesalahannya baru muncul saat dirender.
 */
export interface WarehouseDashboard {
  totalProducts: number;
  totalStockValue: Rupiah;
  todayMovements: { in: number; out: number; adjustment: number };
  lowStockItems: { productId: UUID; name: string; qty: number; threshold: number }[];
  recentMovements: WarehouseRecentMovement[];
}

export interface WarehouseRecentMovement extends DocumentTimeZone {
  id: UUID;
  productId: UUID;
  productName: string;
  qty: number;
  movementType: MovementType;
  refType: MovementRefType;
  createdAt: ISODateString;
}

export interface SalesDashboard {
  todaySales: Rupiah;
  monthSales: Rupiah;
  myOutstandingReceivables: Rupiah;
  outletsToVisit: number;
  topProductsByMe: TopProduct[];
  /** `createdTz` ikut karena kartunya memajang JAM `issuedAt`, bukan cuma tanggal. */
  recentOrders: ({ id: UUID; docNo: string; outletName: string; totalAmount: Rupiah; issuedAt: ISODateString } & DocumentTimeZone)[];
  activeTrip?: { id: UUID; routeName: string; status: TripStatus; currentDay: number; totalDays: number } | null;
}

export interface ProductForecast {
  productId: UUID;
  productName: string;
  movingAverage30: number;
  currentStock: number;
  estimatedDaysCover: number;
  reorderSuggestion?: { qty: number; urgency: "LOW" | "MEDIUM" | "HIGH" } | null;
}

// ─── Notification ───────────────────────────────────────────────────────────
export interface Notification {
  id: UUID;
  type: NotificationType;
  title: string;
  body?: string | null;
  isRead: boolean;
  createdAt: ISODateString;
}

/**
 * Respons `GET /notifications`. `unreadCount` dihitung backend (bukan `items.length`
 * yang belum dibaca) karena daftar item dipotong untuk lonceng, sedangkan badge
 * harus menunjukkan jumlah sebenarnya.
 */
export interface NotificationFeed {
  unreadCount: number;
  items: Notification[];
}
