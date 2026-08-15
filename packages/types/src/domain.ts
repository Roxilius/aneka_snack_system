/**
 * Entitas domain BASE Aneka Snack — MENGIKUTI DTO backend (API_CONTRACT §2–14),
 * termasuk field denormalisasi/agregat yang dikomputasi server (mis. `categoryName`,
 * `outstandingAmount`). App mem-`Pick`/proyeksi + menambah view/form sendiri; JANGAN
 * re-deklarasi entity di app. Mobile menambah field device-local (clientId/synced/…) di
 * lapisan db, bukan di sini.
 */
import type { PageResponse } from "./api";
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
  ReceivableAgingStatus,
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
/**
 * Lokasi stok — sumber `GET /stock/locations` (§5.5).
 *
 * `metadata` milik entity backend sengaja TIDAK dibawa: satu-satunya pemakainya adalah
 * lokasi titip, isinya JSON bebas, dan layar mana pun yang menampilkannya akan mulai
 * bergantung pada bentuk yang justru dibiarkan bebas (`StockLocationResponse`).
 */
export interface StockLocation {
  id: UUID;
  name: string;
  type: StockLocationType;
  /** Hanya terisi bila `type === "VAN"` — sales pemilik van itu. */
  ownerUserId?: UUID | null;
  isActive: boolean;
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
/**
 * Trip — `TripResponse` (§6.1), dipakai daftar maupun hasil create.
 *
 * `routeName`/`salesUserName` dilengkapi backend secara BATCH (sekali per halaman,
 * bukan sekali per baris) dan boleh null bila rujukannya sudah tidak ada; layar
 * menampilkan id-nya sebagai cadangan alih-alih baris kosong.
 */
export interface Trip extends DocumentTimeZone {
  id: UUID;
  routeId: UUID;
  routeName?: string | null;
  salesUserId: UUID;
  salesUserName?: string | null;
  /**
   * WAJIB, tidak pernah null: `trips.van_location_id` NOT NULL (V009) dan
   * `CreateTripRequest.vanLocationId` `@NotNull` — trip tanpa van tidak bisa dibuat.
   * Membuatnya opsional di sini akan memaksa setiap pemakai menangani keadaan yang
   * tak pernah terjadi, dan guard "van harus kosong" saat tutup trip kehilangan
   * sasarannya.
   */
  vanLocationId: UUID;
  status: TripStatus;
  plannedStartDate: ISODate;
  /** Null bila trip tanpa rencana selesai — Jackson menyerialkannya sebagai null. */
  plannedEndDate?: ISODate | null;
  /**
   * Terisi sebagai AKIBAT muat van, bukan lewat aksi "Mulai trip" (UC-O-16 Alt-A) —
   * karena itu ia null selama trip masih `PLANNED`.
   */
  actualStartAt?: ISODateString | null;
  actualEndAt?: ISODateString | null;
  notes?: string | null;
}

/**
 * Agregat BERJALAN sebuah trip — `TripDetailResponse.Summary` (§6.1).
 *
 * Empat angka pertama akan 0 sampai sisi tulis modul penjualan mendarat (TECH_DEBT
 * T-2); `totalExpense` sudah hidup sejak sekarang. Layar WAJIB menyebutkan sebabnya:
 * Rp 0 tanpa keterangan terbaca sebagai kerusakan, dan owner yang menyimpulkan "trip
 * ini tidak menjual apa pun" akan salah.
 */
export interface TripSummary {
  totalSales: Rupiah;
  totalCashCollected: Rupiah;
  totalTransferCollected: Rupiah;
  totalOutstandingReceivable: Rupiah;
  totalExpense: Rupiah;
  /**
   * Setoran yang SEHARUSNYA: `totalCashCollected − totalExpense`. Dihitung BACKEND,
   * bukan di layar — dialog tutup trip dan `trip_closures` harus menyebut angka yang
   * sama persis, dan dua tempat menghitung berarti dua peluang berbeda.
   */
  expectedDeposit: Rupiah;
}

/** `GET /trips/{id}` — trip beserta ringkasan berjalannya. */
export interface TripDetail extends Trip {
  summary: TripSummary;
}

/**
 * Satu KEMASAN dalam packing list — bukan satu baris ledger stok.
 *
 * Boleh ada beberapa baris untuk produk yang sama (isi kardus variatif); stok tidak
 * melacak identitas kardus, dan movement yang lahir darinya DIAGREGASI per
 * (produk, kondisi). `packageLabel` & `weightKg` murni catatan logistik.
 */
export interface PackingListItem {
  /** Ada pada respons (baris tersimpan), tak ada pada payload kirim. */
  id?: UUID;
  packageLabel?: string | null;
  packageType: PackageType;
  productId: UUID;
  condition: StockCondition;
  qty: number;
  weightKg?: number | null;
}

/**
 * Muat van — `VanLoadingResponse` (§6.1).
 *
 * `tripStatus` ikut dibawa karena muat van MENGUBAHNYA menjadi `IN_PROGRESS` sebagai
 * akibat. Tanpa itu layar gudang harus memuat ulang trip hanya untuk mengetahui apa
 * yang baru saja dilakukannya sendiri.
 */
export interface VanLoading extends DocumentTimeZone {
  id: UUID;
  tripId: UUID;
  tripStatus: TripStatus;
  /**
   * Terisi pada response CREATE, null pada riwayat (`GET /trips/{id}/van-loadings`):
   * gudang asal tidak disimpan di `trip.trip_van_loadings`, ia hanya hidup di movement
   * yang lahir dari dokumen ini. Backend mengaku tidak tahu alih-alih menebaknya dari
   * "gudang satu-satunya" — tebakan itu jadi salah begitu gudang kedua dibuka.
   */
  sourceLocationId?: UUID | null;
  vanLocationId: UUID;
  loadedAt: ISODateString;
  notes?: string | null;
  items: PackingListItem[];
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

/**
 * Kiriman cargo — `CargoShipmentResponse` (§6.2).
 *
 * Status hanya `IN_TRANSIT` → `PICKED_UP` (atau `CANCELED`). **Tidak ada `ARRIVED`**
 * (dibuang 19 Jul 2026): gudang tak punya cara mengetahui kapan barang tiba di loket,
 * sehingga status itu akan selalu diisi tebakan.
 */
export interface CargoShipment extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  tripId: UUID;
  /** Permintaan top-up yang dipenuhi kiriman ini; null bila dikirim tanpa diminta. */
  topupRequestId?: UUID | null;
  expedition?: string | null;
  trackingNo?: string | null;
  destinationCity?: string | null;
  destinationLoket?: string | null;
  /** UTC; ditampilkan MEMAKAI `createdTz` milik dokumen ini. */
  shippedAt?: ISODateString | null;
  estimatedArrivalAt?: ISODateString | null;
  /** Dasar tarif ekspedisi, bukan angka stok. */
  totalWeightKg?: number | null;
  status: CargoStatus;
  notes?: string | null;
  items: PackingListItem[];
}

/**
 * Pengambilan cargo di loket — `CargoPickupResponse` (§6.2).
 *
 * Tidak membawa sisa yang dititipkan: barang yang tak muat di van menjadi dokumen
 * TERSENDIRI (`StockTitip` dengan `sourceLocationId` = lokasi transit cargo). Satu
 * dokumen yang memindahkan stok ke dua arah tak bisa lagi menjawab berapa yang
 * benar-benar naik van.
 */
export interface CargoPickup extends DocumentTimeZone {
  id: UUID;
  shipmentId: UUID;
  /** Selalu `PICKED_UP` sesudah berhasil — dibawa agar layar tak perlu memuat ulang. */
  shipmentStatus: CargoStatus;
  vanLocationId: UUID;
  pickedAt: ISODateString;
  notes?: string | null;
  /**
   * Per (produk, kondisi), BUKAN per kemasan: kardus yang sudah dibuka di loket tak
   * lagi punya identitas yang bisa dicocokkan dengan apa pun.
   */
  receivedItems: { productId: UUID; qty: number; condition: StockCondition }[];
}

export interface TopupRequestItem {
  id?: UUID;
  productId: UUID;
  productName?: string | null;
  qty: number;
  /**
   * Berapa pcs yang benar-benar dikirim untuk produk ini; 0 selama belum ada cargo.
   * Dipajang berdampingan dengan `qty` agar "terpenuhi sebagian" bisa dibaca sebagai
   * angka, bukan hanya sebagai label status.
   */
  fulfilledQty: number;
}

/**
 * Permintaan top-up — `TopupRequestResponse` (§6.3).
 *
 * Status bergerak SENDIRI ke `FULFILLED`/`PARTIALLY_FULFILLED` saat gudang menerbitkan
 * cargo yang menyebut permintaan ini — tidak ada aksi "Penuhi" tersendiri. Satu-satunya
 * aksi manual adalah `REJECTED` (alasan wajib).
 */
export interface TopupRequest extends DocumentTimeZone {
  id: UUID;
  tripId: UUID;
  requestedByUserId: UUID;
  requestedByUserName?: string | null;
  /** USULAN loket/kota tujuan, bukan keputusan — gudang yang menetapkan tujuan aktual. */
  destination?: string | null;
  status: TopupStatus;
  notes?: string | null;
  /** Null selain status `REJECTED`. */
  rejectReason?: string | null;
  /** Cargo yang memenuhi; null selama masih `PENDING` atau `REJECTED`. */
  cargoShipmentId?: UUID | null;
  requestedAt: ISODateString;
  items: TopupRequestItem[];
}

export interface StockTitipItem {
  id?: UUID;
  productId: UUID;
  productName?: string | null;
  condition: StockCondition;
  qty: number;
  /**
   * Sudah terambil kembali; `qty - pickedQty` adalah sisa yang masih dititipkan.
   * Keduanya dibawa apa adanya alih-alih hanya sisanya, supaya layar bisa menampilkan
   * "40 dari 100 sudah diambil" tanpa menyimpan angka awalnya sendiri.
   */
  pickedQty?: number | null;
  packageLabel?: string | null;
  packageType?: PackageType;
  weightKg?: number | null;
}

/**
 * Titip barang — `StockTitipResponse` (§6.4). **Titip = parkir stok**, BUKAN konsinyasi:
 * barangnya tidak dijual.
 *
 * `status` tetap `OPEN` selama masih ada sisa di baris mana pun — termasuk setelah
 * tripnya DITUTUP. Titip yang belum diambil adalah barang perusahaan yang masih berada
 * di tempat orang lain; menghilangkannya dari daftar saat trip selesai berarti
 * kehilangan jejaknya (UC-O-17 Alt-A).
 */
export interface StockTitip extends DocumentTimeZone {
  id: UUID;
  tripId: UUID;
  /** Asal barang: van (umum) atau `CARGO_IN_TRANSIT` (sisa yang tak muat saat ambil cargo). */
  sourceLocationId: UUID;
  /** Lokasi `CARGO_TITIP` yang dibuat-atau-ditemukan server dari `titipPlace`. */
  titipLocationId: UUID;
  /** Namanya, dibawa ulang agar layar tak perlu memanggil daftar lokasi demi satu label. */
  titipPlaceName?: string | null;
  titipPlace?: { name: string; type: TitipPlaceType };
  titipedAt: ISODateString;
  status: TitipStatus;
  notes?: string | null;
  items: StockTitipItem[];
}

/**
 * Pengambilan titipan — `TitipPickupResponse` (§6.4). Boleh SEBAGIAN.
 *
 * `titipStatus` ikut dibawa karena ia bergerak sebagai akibat: `PICKED_UP` hanya saat
 * seluruh baris habis. Tanpa itu layar harus memuat ulang titipnya hanya untuk tahu
 * apakah pengambilan barusan sudah menutup dokumennya.
 */
export interface TitipPickup extends DocumentTimeZone {
  titipId: UUID;
  titipStatus: TitipStatus;
  vanLocationId: UUID;
  pickedAt: ISODateString;
  notes?: string | null;
  items: {
    /** Baris titip, BUKAN produk: satu produk boleh punya beberapa baris (dua kardus). */
    titipItemId: UUID;
    productId: UUID;
    qty: number;
    pickedQty: number;
    remainingQty: number;
  }[];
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
  /** `null` pada walk-in — pembeli di depan van tak punya outlet. */
  outletId?: UUID | null;
  tripId?: UUID | null;
  /** `null` bila quotation tak lahir dari kunjungan (mis. trip lama tanpa activity). */
  activityId?: UUID | null;
  status: QuotationStatus;
  isReturned?: boolean;
  isWalkIn?: boolean;
  /**
   * Waktu dokumen terbit, UTC — ditampilkan MEMAKAI `createdTz` di bawah.
   *
   * Sempat luput dari tipe BASE ini padahal `QuotationResponse` backend mengirimnya dan
   * `quotationSchema` memvalidasinya: akibatnya field-nya sampai ke klien lalu tak
   * terlihat TypeScript, dan kartu quotation tak bisa menyebut kapan serah-terimanya
   * terjadi. `optional` mengikuti skemanya, bukan mengaku ragu.
   */
  createdAt?: ISODateString;
  subtotal: Rupiah;
  /**
   * `productName` IKUT sejak 14 Agu 2026 — `QuotationResponse.Item` backend kini
   * membawanya.
   *
   * Sebelumnya sengaja dihilangkan dengan alasan "nama produknya bisa dibaca dari baris
   * invoice". Alasan itu runtuh persis pada dokumen yang paling membutuhkannya:
   * quotation KONSINYASI (`PENDING`) belum punya invoice sama sekali, jadi tak ada baris
   * invoice untuk dibaca — sementara barangnya justru sedang FISIK berada di outlet.
   */
  items?: LineItem[];
  /**
   * RINGKASAN invoice yang lahir dari quotation ini, bukan invoice penuh.
   *
   * Dulu bertipe `Invoice`, dan itu keliru: `QuotationResponse.InvoiceSummary` hanya
   * membawa empat field. Kontrak yang menuntut bentuk penuh akan menolak SETIAP
   * quotation ber-invoice begitu env diarahkan ke backend nyata.
   */
  invoice?: QuotationInvoiceSummary | null;
}

/** Sambungan rantai `activity → quotation → invoice` (§7.3). */
export interface QuotationInvoiceSummary {
  id: UUID;
  docNo: string;
  totalAmount: Rupiah;
  status: InvoiceStatus;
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

/**
 * Satu penerimaan uang. **Tidak menempel pada kunjungan** — `sales.receipts` sengaja tak
 * punya `activity_id` (API_CONTRACT §8.5): pembayaran berdiri sendiri supaya boleh
 * dilakukan sebelum atau sesudah checkout, bahkan pada kunjungan penagihan tersendiri di
 * hari lain. Satu kuitansi juga boleh melunasi BEBERAPA invoice sekaligus, sehingga ia
 * tak punya satu kunjungan pun untuk ditunjuk.
 *
 * Tautannya karena itu lewat `allocations` → invoice → quotation → activity.
 */

export interface Receipt extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  /** `null` pada walk-in — pembeli di depan van tak punya outlet. */
  outletId?: UUID | null;
  /** Hasil pelabelan `OutletClient`; `null` bila outletnya sudah dihapus. */
  outletName?: string | null;
  /**
   * Trip yang menerima uang ini — satu-satunya lingkup yang memuat kuitansi WALK-IN,
   * yang tak punya outlet.
   *
   * **`null` sejak 15 Agu 2026**: kuitansi KANTOR (`POST /receipts/office`) mencatat
   * pembayaran outlet yang masuk langsung ke rekening owner, dan itu terjadi justru saat
   * tidak ada trip. `receipts.trip_id` yang dulu NOT NULL karena itu tak lagi bisa
   * dijadikan kunci: kode yang memakai `receipt.tripId` untuk mengelompokkan setoran akan
   * kehilangan seluruh kuitansi kantor, bukan sebagian.
   */
  tripId?: UUID | null;
  isWalkIn: boolean;
  notes?: string | null;
  receivedByUserId: UUID;
  /** Siapa MENERIMA uangnya — pertanyaan pertama saat setoran tak cocok. */
  receivedByUserName?: string | null;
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
  /** Null bila FOC lahir di luar kunjungan mana pun — seharusnya tak terjadi lagi. */
  activityId?: UUID | null;
  /** Null bila `isWalkIn` — pembeli perorangan di depan van tak punya outlet. */
  outletId?: UUID | null;
  outletName?: string | null;
  tripId: UUID;
  isWalkIn: boolean;
  recipientName?: string | null;
  reason: FocReason;
  totalValue: Rupiah;
  notes?: string | null;
  items: LineItem[];
  photos: FocPhoto[];
  givenAt: ISODateString;
  givenByUserId: UUID;
  givenByUserName?: string | null;
}

/**
 * Rekap `GET /foc-transactions` (§10.A.2) — dihitung DI DATABASE atas SELURUH hasil
 * filter, bukan atas halaman yang sedang tampil. Pola yang sama dengan
 * [ExpenseListSummary].
 */
export interface FocListSummary {
  totalValue: Rupiah;
  totalTransactions: number;
  /**
   * Nilainya **RUPIAH per alasan**, bukan cacah transaksi. Parsial dengan sengaja:
   * backend hanya menyertakan alasan yang benar-benar terpakai, jadi periode tanpa satu
   * pun kompensasi keluhan tidak membawa kunci `COMPLAINT_COMPENSATION` — dan alasan yang
   * absen JANGAN dirender sebagai "Rp 0", itu memberi kesan pernah ada padahal tidak.
   */
  byReason: Partial<Record<FocReason, Rupiah>>;
}

/** Amplop `GET /foc-transactions`: daftar + rekapnya berdampingan. */
export interface FocListPage {
  content: PageResponse<FocTransaction>;
  summary: FocListSummary;
}

export interface CheckoutResult {
  context: "ACTIVITY" | "WALK_IN";
  activityId?: UUID | null;
  activityStatus?: ActivityStatus;
  foc: FocTransaction | null;
}

// ─── Swap (retur barang) ────────────────────────────────────────────────────
// `Refund` & `RefundItem` DIHAPUS 14 Agu 2026 bersama tabelnya (V011 §3.9). Retur
// penjualan langsung diselesaikan lewat SWAP — tukar barang, tidak menyentuh uang.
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

/**
 * Rekap `GET /expenses` (§12.2) — dihitung DI DATABASE (`group by`), bukan dijumlahkan
 * layar, dan atas SELURUH hasil filter alih-alih halaman yang sedang tampil.
 *
 * `byCategory` sengaja parsial: backend hanya menyertakan kategori yang benar-benar
 * punya pengeluaran, jadi trip tanpa biaya penginapan tidak membawa kunci `LODGING`.
 */
export interface ExpenseListSummary {
  totalAmount: Rupiah;
  byCategory: Partial<Record<ExpenseCategory, Rupiah>>;
}

/**
 * Amplop `GET /expenses`: daftar + rekapnya berdampingan (§12.2).
 *
 * Bukan `PageResponse` polos — rekap kategori HARUS menyertai daftarnya, dan menaruhnya
 * di permintaan terpisah berarti layar bisa menampilkan halaman dan rekap dari dua
 * keadaan yang berbeda.
 */
export interface ExpenseListPage {
  content: PageResponse<Expense>;
  summary: ExpenseListSummary;
}

// ─── Receivable ─────────────────────────────────────────────────────────────
export interface Receivable {
  outletId: UUID;
  outletName?: string;
  outstandingInvoiceCount: number;
  outstandingAmount: Rupiah;
  oldestDueDate?: ISODate | null;
  /**
   * `PAID` IKUT: outlet yang lunas — dan outlet yang belum pernah bertransaksi —
   * memang membalas status itu. Daftar lama tanpa `PAID` membuat setiap outlet sehat
   * gagal validasi kontrak.
   */
  status: "PENDING" | "PARTIAL" | "OVERDUE" | "PAID";
}

/**
 * Rincian umur piutang satu outlet (FR-AR-04).
 *
 * Embernya dihitung sejak `invoices.issued_at`, BUKAN sejak jatuh tempo — invoice tempo
 * 30 hari yang terbit 40 hari lalu masuk `days31To60`, bukan `days0To30`. Σ keempatnya
 * SELALU sama dengan `outstandingAmount`; invarian itu dijaga backend, jadi layar
 * memajangnya apa adanya alih-alih menjumlahkan ulang.
 */
export interface ReceivableAgingBuckets {
  days0To30: Rupiah;
  days31To60: Rupiah;
  days61To90: Rupiah;
  over90: Rupiah;
}

/**
 * Baris `GET /receivables/aging` (FR-AR-04). Tipe TERSENDIRI, bukan `Receivable` yang
 * ditambahi ember — perbedaannya bukan kosmetik:
 *
 * - `status` di sini TAK PUNYA `PAID`. Daftar ini daftar PEKERJAAN: outlet tanpa piutang
 *   tidak menjadi baris sama sekali, sehingga `PAID` mustahil muncul. Di `Receivable`
 *   (§13.1) `PAID` justru wajib ada.
 * - `outletId` WAJIB, bukan nullable seperti pada invoice. Penjualan walk-in tak pernah
 *   berutang (quotation → invoice → receipt sekali jalan), jadi baris tanpa outlet
 *   mustahil lahir di sini.
 *
 * `daysOverdue` datang dari BACKEND dan tidak dihitung ulang di layar: jam browser bisa
 * berbeda dari jam server, dan ambang 30 hari yang menjadikan sebuah baris `OVERDUE`
 * diputuskan server — dua sumber waktu berarti badge dan angka bisa saling bertentangan
 * pada baris yang sama.
 */
export interface ReceivableAging {
  outletId: UUID;
  /** Hilang saat outletnya dihapus — piutangnya TETAP ada, jadi barisnya tak ikut hilang. */
  outletName?: string | null;
  outstandingInvoiceCount: number;
  outstandingAmount: Rupiah;
  oldestDueDate?: ISODate | null;
  daysOverdue?: number | null;
  status: ReceivableAgingStatus;
  aging: ReceivableAgingBuckets;
}

/**
 * Rekap `GET /receivables/aging` — dihitung DI DATABASE atas SELURUH hasil filter, bukan
 * atas halaman yang sedang tampil. Menjumlahkan `content` di layar hanya akan menampilkan
 * total halaman pertama sambil terlihat seperti total sesungguhnya.
 */
export interface ReceivableAgingSummary {
  outletCount: number;
  totalOutstanding: Rupiah;
  days0To30: Rupiah;
  days31To60: Rupiah;
  days61To90: Rupiah;
  over90: Rupiah;
}

/**
 * Amplop `GET /receivables/aging`: daftar + rekapnya berdampingan — pola yang sama dengan
 * `ExpenseListPage`. Bukan `PageResponse` polos: rekap yang diminta terpisah membuat layar
 * bisa memajang halaman dan total dari dua keadaan yang berbeda.
 */
export interface ReceivableAgingPage {
  content: PageResponse<ReceivableAging>;
  summary: ReceivableAgingSummary;
}

// `CustomerCreditBalance` DIHAPUS 14 Agu 2026. Saldo kredit outlet hanya bisa lahir dari
// approve refund ber-metode CREDIT, dan refund sudah tidak ada — sistem ini pun tak
// mengenal deposit. Selama itu benar, `netReceivable` selalu sama dengan
// `outstandingAmount`, jadi keduanya ikut dibuang: dua angka yang wajib sama adalah dua
// tempat yang bisa berbeda.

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
