/**
 * Entitas domain BASE Aneka Snack — MENGIKUTI DTO backend (API_CONTRACT §2–14),
 * termasuk field denormalisasi/agregat yang dikomputasi server (mis. `categoryName`,
 * `outstandingAmount`). App mem-`Pick`/proyeksi + menambah view/form sendiri; JANGAN
 * re-deklarasi entity di app. Mobile menambah field device-local (clientId/synced/…) di
 * lapisan db, bukan di sini.
 */
import type { PageMetadata, PageResponse } from "./api";
import type { IanaTimeZone, ISODate, ISODateString, Rupiah, UUID } from "./primitives";
import type {
  ActivityKind,
  AuditAction,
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
  ReportExportStatus,
  ReportFormat,
  ReportType,
  RoleName,
  SettingCategory,
  SettingValueType,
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
  /**
   * Termin pembayaran dalam HARI (D3, 21 Agu 2026) — invoice outlet ini mewarisinya
   * sebagai `dueDate` saat terbit. `0` berarti tunai: jatuh tempo pada hari yang sama.
   *
   * Opsional di tipe, bukan karena boleh kosong di server (kolomnya NOT NULL) melainkan
   * karena potret outlet yang lebih ramping juga memakai tipe ini.
   */
  paymentTermDays?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  status: OutletStatus;
  createdAt?: ISODateString;
}

/**
 * Golongan harga sebagai PILIHAN — id, kode, nama, tanpa isinya (2 Sep 2026).
 *
 * Sengaja bukan `PriceCode` yang lebih gemuk: form outlet baru di mobile hanya perlu
 * memilih satu golongan, dan `itemCount`/`outletCount` di sana adalah angka agregat yang
 * tak pernah dibaca — sekaligus tak pernah dikirim `/sync/pull`.
 */
export interface PriceCodeOption {
  id: UUID;
  code: string;
  name: string;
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
  /** Catatan GUDANG, ditulis saat kiriman dibuat — bukan catatan sales. */
  notes?: string | null;
  items: PackingListItem[];
  /** Kapan sales mengambilnya; null selama masih `IN_TRANSIT`. */
  pickedAt?: ISODateString | null;
  /**
   * Catatan SALES saat mengambil. Sengaja BUKAN `notes`: dua field bernama sama di satu
   * dokumen adalah cara termurah membuat catatan sales terbaca sebagai catatan gudang,
   * dan keduanya berdampingan di kartu riwayat.
   */
  pickupNotes?: string | null;
  /**
   * Jumlah terima per (produk, kondisi); null selama belum diambil — **dan juga pada
   * kiriman yang diambil sebelum jumlah terima mulai disimpan**. Layar wajib mengaku
   * tidak tahu untuk keduanya, bukan menyamakan `items` (surat jalan) dengan jumlah
   * terima.
   */
  receivedItems?: CargoReceivedItem[] | null;
}

/**
 * Satu baris jumlah TERIMA sebuah pengambilan cargo.
 *
 * `qty` boleh 0: baris yang dikirim tetapi tidak diterima sama sekali tetap ada, kalau
 * tidak "0 dari 60" hilang dan selisih terbesar justru jadi satu-satunya yang tak
 * terlihat.
 *
 * `shippedQty`/`variance` **opsional**: keduanya milik server (`variance` kolom GENERATED
 * di database), sementara baris yang lahir OFFLINE di perangkat sales belum punya
 * lawannya sampai pembacaan online berikutnya menimpanya. Selama itu layar menghitung
 * selisihnya lewat `@anekasnack/calc`, bukan dengan menebak nol.
 */
export interface CargoReceivedItem {
  productId: UUID;
  condition: StockCondition;
  qty: number;
  shippedQty?: number | null;
  variance?: number | null;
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
   *
   * Berisi GABUNGAN kunci surat jalan dan yang diterima, jadi barisnya bisa lebih banyak
   * daripada yang dikirim sales: yang dikirim tapi tidak diterima kembali sebagai
   * `qty: 0`, yang tak pernah dikirim sebagai `shippedQty: 0`.
   */
  receivedItems: CargoReceivedItem[];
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
  /**
   * POTRET pembeli saat dokumen terbit — walk-in memakainya sebagai identitas tunggal,
   * slip outlet sebagai salinan nama toko pada saat transaksi.
   *
   * Bukan nama yang BERLAKU: yang terkini datang dari master data. Berguna justru saat
   * outletnya berganti nama atau sudah dihapus.
   */
  customerName?: string | null;
  customerPhone?: string | null;
  /**
   * Catatan bebas sales saat slip dibuat — `QuotationResponse` mengirimnya dan
   * `quotationSchema` memvalidasinya, tetapi tipe BASE ini sempat melewatkannya. Akibatnya
   * field-nya sampai ke klien lalu tak terlihat TypeScript.
   */
  notes?: string | null;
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
  /**
   * Id tagihan yang lahir dari slip ini — bentuk RAMPING dari {@link invoice} (26 Agu 2026).
   *
   * Keduanya menunjuk dokumen yang sama dan datang dari jalur yang berbeda: respons
   * `POST /quotations` membawa ringkasannya, muatan `/sync/pull` membawa id-nya saja. Yang
   * ini dipertahankan sendiri alih-alih dirakit menjadi ringkasan palsu, sebab nomor, nilai,
   * dan status tagihan BERUBAH — ringkasan yang disalin ke slip akan basi diam-diam, dan
   * yang basi di sana adalah status LUNAS.
   *
   * Pemakainya pembayaran WALK-IN: tagihan walk-in ber-`outletId` null, jadi rantai
   * `activity → slip → tagihan` inilah satu-satunya yang bisa memisahkan dua penjualan van
   * yang terbuka bersamaan.
   */
  invoiceId?: UUID | null;
  /**
   * Foto bukti barang yang diserahkan (24 Agu 2026) — OPSIONAL sejak lahirnya.
   *
   * Opsional dengan sengaja, berbeda dari foto FOC yang wajib: slip adalah dokumen yang SAH
   * tanpa foto, dan mewajibkannya berarti barang yang benar-benar diserahkan tidak tercatat
   * sama sekali hanya karena kamera perangkat bermasalah.
   */
  photoUrls?: string[] | null;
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
 * Satu penerimaan uang.
 *
 * **Sejak 24 Agu 2026 ia BOLEH menempel pada kunjungan** (`activityId`, J12) — sebelumnya
 * tidak, dan catatan lama di sini menyatakan sebaliknya. Yang membuat aturan itu berubah
 * bukan selera melainkan alur lapangan: menagih adalah langkah KELIMA di dalam kunjungan,
 * dan riwayat kunjungan yang tak bisa menyebut pembayarannya memaksa pembacanya menebak
 * dari jam.
 *
 * Tautannya tetap bisa lewat `allocations` → invoice → quotation → activity, dan itu jalur
 * yang berbeda maknanya: yang satu menjawab "tagihan mana yang ditutup", yang satu lagi
 * "uangnya diserahkan pada kedatangan yang mana". Satu kuitansi boleh melunasi BEBERAPA
 * invoice — kerap dari beberapa kunjungan — jadi keduanya memang tak bisa saling
 * menggantikan.
 */

export interface Receipt extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  /** `null` pada walk-in — pembeli di depan van tak punya outlet. */
  outletId?: UUID | null;
  /**
   * Kunjungan tempat uang ini diserahkan (J12); `null` bila ditagih di luar kunjungan —
   * lewat menu pembayaran tingkat trip, atau dicatat owner di kantor.
   */
  activityId?: UUID | null;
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

// ─── Balance stock (retur barang) ───────────────────────────────────────────

/** Satu produk yang dihitung ulang di rak, dipilah per kondisi saat pulang. */
export interface BalanceReturnItem {
  productId: UUID;
  /** `null` bila produknya sudah dihapus — barisnya tetap ada. */
  productName?: string | null;
  qtyGood: number;
  qtyObbf: number;
  qtySpoiled: number;
}

/**
 * Satu DOKUMEN balance stock (§9.1a) — apa yang dihitung ulang di rak pada satu kunjungan,
 * untuk satu slip.
 *
 * <b>Dokumen, bukan baris.</b> Yang tersimpan di server adalah satu baris per produk; yang
 * dibaca orang adalah perhitungannya sebagai satu kesatuan. Karena itu `notes` berdiri di
 * sini, bukan di tiap baris — catatannya memang ditulis SEKALI untuk seluruh perhitungan.
 *
 * <b>Tanpa `id` tunggal</b>, dan itu bukan field yang terlupa: dokumen ini memang tak punya
 * satu id di server (yang ber-id adalah barisnya), sehingga `activityStockReturnIds` yang
 * menjadi pengenalnya.
 */
export interface BalanceStockDocument extends DocumentTimeZone {
  activityId: UUID;
  /** Slip yang ditutupnya; `null` hanya dari data lama atau sisipan manual. */
  quotationId?: UUID | null;
  activityStockReturnIds: UUID[];
  notes?: string | null;
  createdAt?: ISODateString | null;
  returnItems: BalanceReturnItem[];
  /** Foto bukti perhitungan (24 Agu 2026) — daftar kosong bila memang tak ada. */
  photoUrls?: string[] | null;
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

// ─── Swap (tukar barang) ────────────────────────────────────────────────────
// `Refund` & `RefundItem` DIHAPUS 14 Agu 2026 bersama tabelnya (V011 §3.9). Retur
// penjualan langsung diselesaikan lewat SWAP — tukar barang, tidak menyentuh uang.
export interface SwapItem {
  productId: UUID;
  qty: number;
  /** Kondisi barang yang MASUK van; yang keluar selalu `GOOD` (J14). Produknya SAMA — 1:1. */
  returnedCondition: StockCondition;
  /** `null` bila produknya sudah dihapus dari katalog — barisnya tetap ada. */
  productName?: string | null;
}

/**
 * Tukar barang yang SUDAH TERTAGIH (§11.5) — nol uang, invoice asal tak berubah.
 *
 * <b>Menunjuk SLIP, bukan tagihan</b> (J20, 29 Agu 2026 — sebelumnya `invoiceId`). Yang
 * ditukar selalu barang dari sebuah slip, dan quotation adalah dokumen BARANGNYA; invoice
 * hanya dokumen uangnya. Slipnya boleh yang SUDAH ditutup — justru itu yang paling lazim.
 *
 * <b>Tanpa `docNo` dan tanpa field keadaan.</b> Swap tak masuk deret nomor mana pun (§10.B),
 * dan ia TUNTAS SEKETIKA: barangnya sudah dibayar, jadi begitu ditukar ia milik outlet.
 */
export interface Swap extends DocumentTimeZone {
  id: UUID;
  quotationId: UUID;
  /** Nomor slip asal — itulah yang dibacakan sales, bukan id-nya. */
  quotationDocNo?: string | null;
  outletId?: UUID | null;
  tripId?: UUID | null;
  activityId?: UUID | null;
  notes?: string | null;
  createdAt?: string | null;
  items: SwapItem[];
  /** Selalu berisi minimal satu — foto wajib sejak endpointnya lahir. */
  photoUrls: string[];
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

/**
 * Satu batang pada grafik "sales teratas" (§14.1, UC-O-23 K9).
 *
 * Backend memotongnya di 5 baris, urut `totalSales` menurun, dan HANYA memuat sales
 * yang `totalSales > 0` — batang bernilai nol bukan "sales teratas", ia hanya membuat
 * grafik penuh oleh nama yang tidak menjual apa pun. Konsekuensinya array ini boleh
 * KOSONG dan itu keadaan yang sah, bukan gagal muat.
 */
export interface TopSales {
  salesUserId: UUID;
  salesName: string;
  totalSales: Rupiah;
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
  /**
   * Lima sales dengan penjualan tertinggi pada periode dashboard (`today|month|year`),
   * BUKAN periode layar Performance (§2.1 UC-O-23) — dua endpoint, dua rentang, dan
   * angkanya memang boleh berbeda.
   */
  topSales: TopSales[];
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

/**
 * Dashboard sales (§14.3, UC-S-04) — layar pertama aplikasi lapangan.
 *
 * **TANPA `?period=`, dan itu keputusan bentuk, bukan penyederhanaan.** Dashboard ini
 * adalah POTRET TRIP BERJALAN, bukan laporan periode: yang ditanyakan sales di lapangan
 * adalah "sudah berapa yang terkumpul sejak berangkat, dan berapa uang fisik yang harus
 * saya setor nanti" — pertanyaan yang jendela waktu justru mengaburkannya. Sebuah pemilih
 * periode di atas angka-angka ini akan memotong satu trip menjadi potongan yang tak pernah
 * dipakai siapa pun untuk memutuskan apa pun.
 *
 * **Tiga LINGKUP hidup berdampingan, dan itu disengaja.** Yang membacanya sebagai satu
 * lingkup akan memajang angka yang saling bertentangan tanpa ada yang terlihat salah:
 *
 * 1. **Trip berjalan** — `totalSales`, `totalCollected`, `cashOnHand`, `totalExpense`,
 *    `newDebt`, `outletsVisited`, `routeOutletCount`, `outletsToVisit`.
 * 2. **Hari ini** — `outletsVisitedToday`, dan HANYA itu.
 * 3. **Sepanjang waktu, lintas trip** — `outstandingReceivablesOutlets`.
 *
 * Tanpa trip berjalan seluruh angka lingkup 1 bernilai 0 dan `activeTrip` null, TETAPI
 * `outstandingReceivablesOutlets` tetap terisi: piutang tidak ikut berhenti saat tripnya
 * selesai, dan sales yang sedang di rumah justru perlu melihatnya.
 *
 * **Muatan van TIDAK ada di sini.** Isi van dibaca layar langsung dari modul stok
 * (`GET /stock/balances?locationId=<trip.vanLocationId>`, izin `stock:view` yang memang
 * dipegang sales) dan di-cache ke perangkat. Menitipkannya di dashboard berarti sales
 * kehilangan daftar barangnya persis saat ia berdiri di depan outlet tanpa sinyal — dan
 * ringkasan qty tanpa rincian per kondisi tidak cukup untuk menawarkan barang.
 *
 * **Jumlah antrean outbox juga TIDAK ada di sini.** Ia murni keadaan PERANGKAT — server
 * tidak pernah tahu ada berapa mutasi yang belum terkirim, dan field yang menjanjikannya
 * akan selalu melaporkan 0 tepat saat sinyal mati, yaitu satu-satunya saat angka itu
 * berarti.
 */
export interface SalesDashboard {
  /**
   * Trip yang sedang dijalani sales. `null` = tidak sedang bertrip — keadaan SAH, bukan
   * gagal muat, dan layar wajib mengatakannya.
   */
  activeTrip: {
    id: UUID;
    routeName: string;
    status: TripStatus;
    /**
     * Hari ke-berapa trip berjalan. **0 berarti trip belum berangkat** (hari ini masih
     * sebelum `plannedStartDate`) — bukan data hilang, dan bukan "hari ke-1".
     */
    currentDay: number;
    /**
     * Lama trip yang direncanakan. **`null` = trip tanpa rencana selesai**
     * (`plannedEndDate` kosong). JANGAN dijadikan 0: "hari 3 dari 0" adalah kalimat yang
     * mustahil, sedangkan "hari 3" tanpa penyebut adalah kenyataannya.
     */
    totalDays: number | null;
  } | null;
  /**
   * Σ quotation trip ini — nilai barang yang KELUAR ke outlet, bukan uang yang tertagih.
   * Bersebelahan dengan `totalCollected` ia mudah dibaca sebagai "uang masuk"; selisih
   * keduanya justru piutang yang lahir hari-hari ini (`newDebt`).
   */
  totalSales: Rupiah;
  /** Σ receipt trip ini — tunai + transfer. Uang yang benar-benar diterima. */
  totalCollected: Rupiah;
  /**
   * Σ receipt TUNAI trip ini — BAGIAN dari `totalCollected`, bukan tambahannya.
   *
   * Ini angka yang paling berkonsekuensi di layar: inilah uang fisik yang harus disetor
   * saat trip ditutup, dan selisihnya dengan setoran nyata yang menjadi temuan owner.
   * Transfer sudah masuk rekening perusahaan, jadi ia ada di `totalCollected` tetapi
   * TIDAK di sini.
   */
  cashOnHand: Rupiah;
  /** Σ biaya trip ini (bensin, makan, tol, penginapan). */
  totalExpense: Rupiah;
  /**
   * SALDO seluruh tagihan outlet yang belum lunas, **LINTAS TRIP** — tidak ikut berhenti
   * saat trip selesai.
   *
   * Angka yang DIAM saat konteksnya berganti terbaca persis seperti angka yang rusak,
   * jadi layar WAJIB menyebut lingkupnya di label kartunya — aturan yang sama dengan kolom
   * `outstandingReceivable` di layar Performance owner (§14.5).
   */
  outstandingReceivablesOutlets: Rupiah;
  /**
   * Invoice yang TERBIT pada trip ini dan belum lunas — **BAGIAN dari**
   * `outstandingReceivablesOutlets`, bukan tambahannya.
   *
   * Dua angka bersebelahan yang saling memuat akan dijumlahkan pembacanya bila tidak
   * dikatakan, dan hasilnya adalah piutang yang dilaporkan dua kali. Label di layar wajib
   * menyatakan hubungan itu.
   */
  newDebt: Rupiah;
  /**
   * Outlet RUTE yang sudah dikunjungi sepanjang trip ini — irisan `rute ∩ dikunjungi`.
   *
   * Penyebutnya `routeOutletCount`, dan invariannya WAJIB dipegang backend:
   * `outletsVisited + outletsToVisit === routeOutletCount`. Layar memajang satu pecahan
   * dari ketiganya; pecahan kedua di layar yang sama membuat pembacanya mencari hubungan
   * antara dua rasio yang tidak pernah dimaksudkan berhubungan.
   */
  outletsVisited: number;
  /**
   * Outlet DISTINCT yang dikunjungi **HARI INI**, TANPA dibatasi rute — kunjungan walk-in
   * dan outlet di luar rute ikut tercacah.
   *
   * Karena itu ia TIDAK punya penyebut dan tidak boleh dipasangkan dengan
   * `routeOutletCount`: "5/8" yang pembilangnya menghitung himpunan lain dari penyebutnya
   * adalah pecahan yang bisa melewati 1. Layar menampilkannya sebagai angka polos.
   */
  outletsVisitedToday: number;
  /** Banyaknya outlet pada rute trip berjalan — penyebut bagi `outletsVisited`. */
  routeOutletCount: number;
  /**
   * Sisa outlet rute yang belum dikunjungi sepanjang trip ini. Selisih HIMPUNAN yang
   * dihitung backend, bukan `routeOutletCount − outletsVisited` di layar — keduanya
   * memang harus sama, dan pengurangan di klien menghilangkan kemampuan melihat saat
   * keduanya TIDAK sama.
   */
  outletsToVisit: number;
}

export interface ProductForecast {
  productId: UUID;
  productName: string;
  movingAverage30: number;
  currentStock: number;
  estimatedDaysCover: number;
  reorderSuggestion?: { qty: number; urgency: "LOW" | "MEDIUM" | "HIGH" } | null;
}

// ─── Performance per sales (UC-O-23, §2.1–2.2) ──────────────────────────────
/**
 * Satu baris `GET /performance/sales` — SATU sales, bukan satu trip.
 *
 * Atribusinya seragam lewat `trip.sales_user_id` (bukan pembuat dokumen), sehingga
 * seluruh angka di baris ini menjawab pertanyaan yang sama: "apa yang dihasilkan orang
 * ini pada periode itu". Barisnya memuat SETIAP `SALES_STAFF` aktif — termasuk yang
 * seluruh angkanya nol, sebab layar ini layar PENILAIAN dan sales yang tidak menjual
 * apa pun justru temuan yang dicari, bukan baris yang boleh hilang.
 */
export interface SalesPerformance {
  salesUserId: UUID;
  /** Dari `UserClient` (batch). Sales yang namanya tak ditemukan TETAP menjadi baris. */
  salesName: string;
  tripCount: number;
  totalSales: Rupiah;
  invoiceCount: number;
  /**
   * `COUNT(DISTINCT outlet_id)` dari kunjungan NORMAL yang COMPLETED — walk-in tak punya
   * outlet sehingga tak pernah tercacah, meski uangnya ikut di `totalSales`.
   */
  outletVisited: number;
  focValue: Rupiah;
  expenseTotal: Rupiah;
  /**
   * `totalSales − expenseTotal`, dihitung BACKEND. BOLEH negatif — bukan `Rupiah` yang
   * selalu ≥ 0: sales yang mengeluarkan biaya tanpa (atau sebelum) menjual adalah
   * keadaan normal, dan selama pencatatan penjualan belum ada (T-2) justru keadaan baku.
   */
  marginTrip: number;
  /**
   * Rata-rata `completed_at − check_in_at` dalam menit bulat, hanya dari kunjungan
   * OUTLET_VISIT/NORMAL/COMPLETED. `null` bila TIDAK ADA satu pun — bukan 0, sebab
   * 0 menit berarti kunjungan yang selesai seketika, dan itu keadaan yang berbeda.
   */
  avgActivityDurationMinutes: number | null;
  /** SALDO, tanpa batas periode: piutang dari trip lama tetap melekat pada sales itu. */
  outstandingReceivable: Rupiah;
}

/**
 * Rekap `GET /performance/sales` — dihitung server atas SELURUH sales, bukan atas baris
 * yang tampil. Dua hal yang mudah salah ditiru:
 *
 * 1. **`outletVisited` di sini BUKAN penjumlahan kolom per baris**, melainkan satu
 *    perhitungan distinct atas gabungan seluruh trip: outlet yang dilayani dua sales
 *    hanya dihitung sekali. Menjumlahkan kolomnya melaporkan angka yang lebih besar dari
 *    jumlah outlet yang perusahaan ini punya.
 * 2. **`avgActivityDurationMinutes` sengaja TIDAK ADA di sini** — rata-rata dari
 *    rata-rata bukan rata-rata, dan satu-satunya cara memajangnya adalah salah.
 */
export interface SalesPerformanceSummary {
  salesCount: number;
  /** Rentang yang BENAR-BENAR dipakai server, tanggal WIB. Layar memajangnya apa adanya. */
  periodFrom: ISODate;
  /** Hari kalender TERAKHIR yang termasuk (inklusif), bukan batas eksklusifnya. */
  periodTo: ISODate;
  totalSales: Rupiah;
  invoiceCount: number;
  outletVisited: number;
  focValue: Rupiah;
  expenseTotal: Rupiah;
  /** BOLEH negatif — alasan yang sama dengan `SalesPerformance.marginTrip`. */
  marginTrip: number;
  outstandingReceivable: Rupiah;
}

/**
 * Amplop `GET /performance/sales`: daftar + rekap berdampingan — pola yang sama dengan
 * `ReceivableAgingPage`, tapi **TANPA `PageResponse`**. Daftar ini adalah PERINGKAT
 * (`?sortBy=&order=`) atas seluruh sales aktif; peringkat yang terpotong halaman bukan
 * peringkat, dan jumlah barisnya memang sebesar jumlah staf — bukan sebesar tabel
 * transaksi.
 */
export interface SalesPerformanceList {
  content: SalesPerformance[];
  summary: SalesPerformanceSummary;
}

/** KPI drill-down `GET /performance/sales/{userId}` — kolom yang sama dengan satu baris daftar, tanpa identitas. */
export interface SalesPerformanceKpi {
  tripCount: number;
  totalSales: Rupiah;
  invoiceCount: number;
  outletVisited: number;
  focValue: Rupiah;
  expenseTotal: Rupiah;
  /** BOLEH negatif — lihat `SalesPerformance.marginTrip`. */
  marginTrip: number;
  avgActivityDurationMinutes: number | null;
  outstandingReceivable: Rupiah;
}

/**
 * Trip pada drill-down performance. **Bukan `Trip`**: bentuknya lebih ramping (tanpa
 * `salesUserId`/`vanLocationId`/`notes`) dan justru membawa empat agregat yang tak
 * pernah ada di `TripResponse`. Menyebutnya `Trip` membuat layar mengira punya field
 * yang tidak pernah datang.
 */
export interface PerformanceTrip extends DocumentTimeZone {
  tripId: UUID;
  routeId: UUID;
  /** `"—"` bila rutenya sudah hilang — server yang melabelinya, jadi ia string biasa. */
  routeName: string;
  status: TripStatus;
  plannedStartDate: ISODate;
  /** Null selama trip masih `PLANNED`. */
  actualStartAt?: ISODateString | null;
  /** Null selama trip belum ditutup. */
  actualEndAt?: ISODateString | null;
  totalSales: Rupiah;
  invoiceCount: number;
  expenseTotal: Rupiah;
  /** BOLEH negatif — lihat `SalesPerformance.marginTrip`. */
  marginTrip: number;
}

/**
 * Baris dokumen pada drill-down — dipotong 20 terbaru, disaring oleh stempel waktunya
 * SENDIRI (`issuedAt`), bukan oleh tanggal trip induknya.
 *
 * `outletName` STRING BIASA, tidak nullable: server sudah melabelinya `"Walk-in"` bila
 * invoicenya tanpa outlet dan `"—"` bila outletnya dihapus (pola `recentOrders` §14.1).
 * Membuatnya nullable memindahkan keputusan label itu ke layar, dan dua layar akan
 * memutuskannya berbeda.
 */
export interface PerformanceInvoice extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  outletName: string;
  totalAmount: Rupiah;
  paidAmount: Rupiah;
  status: InvoiceStatus;
  issuedAt: ISODateString;
}

/** Baris FOC pada drill-down — 20 terbaru menurut `givenAt`. `outletName` sudah dilabeli server. */
export interface PerformanceFoc extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  outletName: string;
  reason: FocReason;
  totalValue: Rupiah;
  givenAt: ISODateString;
}

/** Baris biaya pada drill-down — 20 terbaru menurut `spentAt`. Tanpa outlet: biaya melekat pada TRIP. */
export interface PerformanceExpense extends DocumentTimeZone {
  id: UUID;
  docNo: string;
  category: ExpenseCategory;
  amount: Rupiah;
  spentAt: ISODateString;
}

/**
 * `GET /performance/sales/{userId}` (§2.2). `userId` yang bukan `SALES_STAFF` aktif
 * dijawab 404, jadi tipe ini tak pernah menggambarkan orang yang sudah keluar.
 *
 * TIDAK ADA field foto di mana pun (K11, TECH_DEBT T-13) — halaman menyebutkan sendiri
 * bahwa foto belum tersedia alih-alih menyediakan field yang selamanya kosong.
 */
export interface SalesPerformanceDetail {
  salesUserId: UUID;
  salesName: string;
  periodFrom: ISODate;
  periodTo: ISODate;
  kpi: SalesPerformanceKpi;
  /** Trip yang BERIRISAN dengan periode, terbaru dulu. Tidak dipotong. */
  trips: PerformanceTrip[];
  /** 20 terbaru. Layar WAJIB menyebutkan pemotongan itu. */
  invoices: PerformanceInvoice[];
  focTransactions: PerformanceFoc[];
  expenses: PerformanceExpense[];
}

// ─── Live monitor trip (UC-O-18b, TECH_DEBT T-12) ───────────────────────────
/**
 * Check-in TERAKHIR yang punya koordinat — titik yang dipajang di peta.
 *
 * `latitude`/`longitude` di sini TIDAK pernah null, dan itu bukan kelalaian: entri ini
 * menurut definisinya adalah check-in yang PUNYA koordinat. Kunjungan yang GPS-nya gagal
 * lock tetap ada di `MonitorActivity` (lat/lng null di sana) — ia hanya tak bisa menjadi
 * titik peta. Membuat lat/lng nullable di sini memaksa layar peta menangani keadaan yang
 * mustahil, lalu diam-diam merender penanda di (0,0) — Teluk Guinea, bukan Aceh.
 *
 * **`outletId`/`outletName` null adalah keadaan NORMAL, bukan jaring pengaman.** Kunjungan
 * `WALK_IN` tak menunjuk outlet mana pun, tapi ia TETAP membawa koordinat seperti
 * kunjungan lain — tak ada aturan di DDL, payload check-in, maupun service yang
 * mengosongkannya. Jadi sebuah penjualan walk-in benar-benar bisa menjadi check-in
 * berkoordinat terakhir pada sebuah trip, dan peta wajib bisa memajang titik yang tak
 * punya nama outlet untuk disebut.
 */
export interface LastCheckIn extends DocumentTimeZone {
  activityId: UUID;
  /** Null pada kunjungan `WALK_IN` — pembeli di depan van tak menunjuk outlet. */
  outletId: UUID | null;
  outletName: string | null;
  latitude: number;
  longitude: number;
  checkInAt: ISODateString;
}

/**
 * Satu outlet pada RUTE trip, urut sesuai rencana kunjungan.
 *
 * Ini daftar RENCANA, bukan daftar kejadian: outlet yang belum dikunjungi tetap jadi
 * baris ber-`visited: false`. Itulah yang membedakannya dari `activities` — yang dicari
 * owner justru outlet yang BELUM disinggahi.
 */
export interface MonitorOutlet {
  outletId: UUID;
  name: string;
  sequenceOrder: number;
  /**
   * Null bila outletnya belum pernah dipetakan. Outlet boleh disetujui tanpa koordinat,
   * jadi peta wajib bisa memajang rute yang sebagian titiknya tak diketahui alih-alih
   * menjatuhkan seluruh layar.
   */
  latitude: number | null;
  longitude: number | null;
  visited: boolean;
  /** Null selama `visited === false`. */
  visitedAt: ISODateString | null;
}

/**
 * Satu kunjungan sepanjang trip — lini masa di bawah peta.
 *
 * `latitude`/`longitude` NULLABLE karena SATU sebab, dan itu normal: perangkat boleh
 * gagal mengunci GPS dalam 10 detik yang disediakan (R-06), sehingga kunjungannya tetap
 * tercatat tanpa titik. Layar wajib membedakan "belum ada titik" dari titik (0,0).
 *
 * **Bukan** karena `WALK_IN` — penjualan walk-in ikut membawa koordinat seperti kunjungan
 * lain; yang membedakannya hanya `outletId` yang kosong.
 */
export interface MonitorActivity extends DocumentTimeZone {
  id: UUID;
  /** Null pada `WALK_IN` — pembeli perorangan di depan van tak menunjuk outlet. */
  outletId: UUID | null;
  outletName: string | null;
  kind: ActivityKind;
  serviceType: ActivityServiceType;
  status: ActivityStatus;
  checkInAt: ISODateString;
  /** Null selama kunjungan masih `STARTED`. */
  completedAt: ISODateString | null;
  latitude: number | null;
  longitude: number | null;
  /**
   * Cacahan foto bukti kunjungan. **Selalu ada; 0 berarti tidak memotret** — itu fakta
   * yang dicari owner, bukan data yang hilang.
   *
   * Sengaja hanya ANGKA, tanpa `photoUrls`: UC-O-18 Exception E2 menetapkan foto bukti
   * dicacah dan tidak dirender di layar owner. Field URL di sini akan mengundang layar
   * merendernya, dan monitor yang menunggu berkas selesai diunduh berhenti memantau.
   */
  photoCount: number;
}

/** Jenis dokumen yang bisa terbit sepanjang satu trip (§F-22). */
export type MonitorDocumentType = "QUOTATION" | "INVOICE" | "RECEIPT" | "FOC" | "SWAP";

/**
 * Satu dokumen yang terbit sepanjang trip.
 *
 * `amount` selalu >= 0. Pada `SWAP` ia 0 dan itu benar — tukar barang sengaja tak
 * menggerakkan uang sama sekali; nol di sini bukan angka yang hilang.
 */
export interface MonitorDocument extends DocumentTimeZone {
  type: MonitorDocumentType;
  id: UUID;
  docNo: string;
  /** Null pada dokumen yang tak lahir dari kunjungan (mis. kuitansi lintas-invoice). */
  activityId: UUID | null;
  outletId: UUID | null;
  outletName: string | null;
  amount: Rupiah;
  issuedAt: ISODateString;
}

/**
 * Rekap trip berjalan, dihitung SERVER.
 *
 * **`outletsVisited` / `routeOutletCount` adalah SATU-SATUNYA pecahan di layar ini, dan
 * kedua sisinya berlingkup sama** — se-trip untuk pembilang, se-rute untuk penyebut,
 * keduanya tanpa jendela harian. Pecahan yang sisi-sisinya berbeda lingkup tidak bisa
 * diselamatkan oleh label (aturan yang sama sudah tertulis di `SalesDashboard`).
 *
 * **`offRouteVisits` SENGAJA tanpa penyebut.** Kunjungan di luar rute tidak punya
 * himpunan pembanding yang direncanakan: `routeOutletCount` adalah penyebut milik
 * outlet yang DIRENCANAKAN, dan memakainya kembali di sini akan melahirkan "4 dari 30"
 * yang berarti sesuatu yang tak pernah dihitung siapa pun.
 */
export interface TripMonitorSummary {
  routeOutletCount: number;
  outletsVisited: number;
  /** Kunjungan ke outlet yang tak ada di rute trip. Angka POLOS, tanpa penyebut. */
  offRouteVisits: number;
  activityCount: number;
  quotationValue: Rupiah;
  invoicedAmount: Rupiah;
  collectedAmount: Rupiah;
  outstandingAmount: Rupiah;
  expenseTotal: Rupiah;
  /** Sisa muatan van (pcs). Tak pernah negatif — saldo stok dijaga backend. */
  vanRemainingQty: number;
  /** Null bila trip belum punya satu pun kunjungan. */
  lastActivityAt: ISODateString | null;
  /**
   * Zona pembuatan `lastActivityAt` — dilewatkan ke `formatDateTime(iso, tz)` supaya jam
   * yang dipajang adalah jam TEMPAT kunjungannya terjadi, berlabel WIB/WITA/WIT.
   *
   * **Hidup-mati BERSAMA `lastActivityAt`**: keduanya null (trip belum punya kunjungan),
   * atau keduanya terisi. Nullability-nya BUKAN bug — zona tanpa waktu tak menerangkan
   * apa pun, dan waktu tanpa zona akan dipajang WIB tanpa label, yang meleset satu jam
   * bagi sales yang bekerja di WITA.
   */
  lastActivityTz: IanaTimeZone | null;
}

/**
 * `GET /trips/{id}/live-monitor` (UC-O-18b, melunasi TECH_DEBT T-12).
 *
 * **`serverTime` WAJIB ada dan tidak nullable.** Umur data lapangan dihitung terhadap
 * jam SERVER, bukan jam browser: sales bekerja tanpa sinyal dan yang terlihat di peta
 * selalu berumur, jadi layar harus mengatakan berapa umurnya. Jam browser bisa salah
 * berjam-jam — dan yang dilaporkannya bukan "jam saya meleset", melainkan "sales baru
 * saja check-in" pada trip yang diam sejak pagi. Karena itu ia bukan `.nullish()`:
 * payload tanpa `serverTime` adalah kerusakan yang harus terlihat di boundary.
 */
export interface TripMonitor {
  tripId: UUID;
  status: TripStatus;
  salesUserId: UUID;
  /**
   * `null` bila akun sales-nya sudah tidak terbaca — user ter-soft-delete tidak
   * dikembalikan `UserClient`, dan rute ter-soft-delete tidak dikembalikan `RouteClient`.
   *
   * Nullable-nya BUKAN kelonggaran: trip yang salesnya dinonaktifkan tetap trip yang
   * pernah berjalan dan tetap harus bisa dibuka. Sempat non-nullable, dan akibatnya
   * seluruh layar monitor jatuh ke gagal-muat pada trip semacam itu — satu nama yang
   * hilang menjatuhkan peta, lini masa, dan seluruh angkanya sekaligus. Layar
   * menampilkan penggantinya apa adanya.
   */
  salesName: string | null;
  routeId: UUID;
  /** `null` dengan sebab yang sama dengan `salesName` — rutenya sudah dihapus. */
  routeName: string | null;
  /** Null selama trip masih `PLANNED` — terisi sebagai akibat muat van (UC-O-16 Alt-A). */
  actualStartAt: ISODateString | null;
  /** Null selama trip belum ditutup. */
  actualEndAt: ISODateString | null;
  /** Jam server saat bundel ini dirakit — dasar hitungan umur data. Lihat catatan di atas. */
  serverTime: ISODateString;
  /**
   * `null` = belum ada satu pun check-in berkoordinat pada trip ini. Keadaan SAH (trip
   * `PLANNED`, atau seluruh kunjungannya gagal lock GPS), bukan gagal muat — peta wajib
   * mengatakannya alih-alih tampil kosong.
   */
  lastCheckIn: LastCheckIn | null;
  outlets: MonitorOutlet[];
  activities: MonitorActivity[];
  documents: MonitorDocument[];
  summary: TripMonitorSummary;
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

// ─── System settings ────────────────────────────────────────────────────────
/**
 * Satu baris `GET /system-settings` (UC-O-25). `value` SELALU string — `valueType`
 * yang menentukan cara membacanya, dan itu berlaku dua arah: `PUT` juga mengirim
 * string, sehingga tidak ada satu pun jalur yang perlu menebak tipe di wire.
 *
 * Tanpa `id`: identitas publik sebuah pengaturan adalah `key`, dan itu yang dipakai URL.
 */
export interface SystemSetting {
  key: string;
  value: string;
  valueType: SettingValueType;
  /**
   * Pilihan sah untuk `valueType === "ENUM"`; larik KOSONG untuk tipe lain — backend
   * sudah memecah `enum_options` agar tak ada klien yang menulis parser koma sendiri.
   */
  enumOptions: string[];
  /** Keterangan berbahasa Indonesia dari seed; dipajang apa adanya, tidak ditulis ulang klien. */
  description: string | null;
  category: SettingCategory;
  /** `false` = dikunci sistem; `PUT` atas baris ini dibalas 422 `SETTING_NOT_EDITABLE`. */
  editable: boolean;
  updatedAt: ISODateString;
}

// ─── Report export (UC-O-26, §19) ───────────────────────────────────────────
/**
 * Saringan sebuah job ekspor, di luar periodenya. Setiap kunci hanya relevan untuk
 * sebagian jenis laporan — `filtersFor(type)` di layar yang menentukan mana yang
 * ditawarkan — dan yang tak dipakai dikirim `null`, bukan dihilangkan.
 */
export interface ReportExportFilters {
  outletId?: UUID | null;
  salesUserId?: UUID | null;
  productId?: UUID | null;
  categoryId?: UUID | null;
  locationId?: UUID | null;
  movementType?: MovementType | null;
  focReason?: FocReason | null;
  /**
   * Status invoice yang ikut di Laporan Penjualan. KOSONG/`null` berarti SEMUA,
   * termasuk `VOID` — laporan untuk pemeriksa pajak justru perlu menjelaskan nomor
   * dokumen yang bolong, jadi kolom Status selalu dipajang berkasnya sekalipun
   * saringannya cuma satu nilai.
   */
  invoiceStatuses?: InvoiceStatus[] | null;
}

/**
 * Satu job ekspor laporan. Yang dikembalikan `POST /report-exports` adalah JOB ini,
 * bukan berkasnya — perakitannya berjalan di latar dan layar riwayat yang menunggunya.
 */
export interface ReportExport {
  id: UUID;
  reportType: ReportType;
  format: ReportFormat;
  status: ReportExportStatus;
  /** Untuk `RECEIVABLE_AGING` nilainya SAMA dengan `dateTo`: aging adalah saldo per tanggal. */
  dateFrom: ISODate;
  dateTo: ISODate;
  filters: ReportExportFilters;
  /** `null` selagi belum selesai. `0` = periode kosong — hasil yang SAH, bukan gagal. */
  rowCount: number | null;
  fileName: string | null;
  fileSizeBytes: number | null;
  /** Kode katalog §16.2, bukan kalimat bebas — layar yang memetakannya ke pesan. */
  errorCode: string | null;
  errorMessage: string | null;
  /**
   * Dihitung SERVER, bukan disimpulkan klien dari `status`: berkas yang sudah disapu
   * cleanup tetap `SUCCEEDED`, dan tombol unduh yang hanya melihat status akan
   * menawarkan berkas yang sudah tidak ada.
   */
  downloadable: boolean;
  startedAt: ISODateString | null;
  finishedAt: ISODateString | null;
  expiresAt: ISODateString | null;
  createdAt: ISODateString;
}

// ── Audit log (§20, UC-O-24) ─────────────────────────────────────────────────

/** Satu baris DAFTAR audit — sengaja tanpa before/after. */
export interface AuditLog {
  id: UUID;
  createdAt: ISODateString;
  /** `null` = aksi sistem (job terjadwal), bukan "tidak diketahui". */
  userId: UUID | null;
  /** `null` bila aksi sistem, atau bila akunnya tak lagi bisa dilabeli. */
  userName: string | null;
  action: AuditAction;
  /**
   * Nama TABEL yang berubah. Sengaja `string`, bukan union tertutup: penulis baru bisa
   * lahir di backend kapan saja, dan nilai tak dikenal harus tetap tampil apa adanya.
   */
  entityType: string;
  entityId: UUID;
  summary: string | null;
}

/** Baris audit BESERTA nilai sebelum & sesudah — dibaca saat dialog detail dibuka. */
export interface AuditLogDetail extends AuditLog {
  ipAddress: string | null;
  userAgent: string | null;
  /** `null` untuk CREATE, dan untuk perubahan yang isinya tak boleh dicatat. */
  before: Record<string, unknown> | null;
  /** `null` untuk DELETE/VOID. */
  after: Record<string, unknown> | null;
}

/**
 * Kebijakan retensi yang sedang berlaku, ikut di setiap balasan daftar (UC-O-24 E1).
 *
 * `oldestRetainedAt` adalah BATAS retensi, bukan baris tertua yang benar-benar ada:
 * penyapunya bulanan, jadi baris di antara batas dan sapuan terakhir masih tersimpan.
 */
export interface AuditRetention {
  retentionMonths: number;
  oldestRetainedAt: ISODateString;
}

/** Amplop `GET /audit-logs`: halaman + kebijakan retensinya. */
export interface AuditLogPage {
  content: AuditLog[];
  metadata: PageMetadata;
  retention: AuditRetention;
}
