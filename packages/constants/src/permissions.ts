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
  // OUTLET_APPROVE DICABUT 2 Sep 2026 bersama alur persetujuan outlet (V003 ikut
  // membuang izinnya). Outlet keliru dibereskan lewat Ubah/Nonaktifkan/Hapus.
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
   * Keluarga SENDIRI sejak V003 §9.11 — sebelumnya kategori menumpang `product:*`
   * sementara kedua endpoint BACA-nya (`GET /categories`, `GET /categories/{id}`)
   * tidak dijaga sama sekali, satu-satunya master data dalam keadaan itu.
   *
   * Alasan pemisahannya sama persis dengan `price_code:*` di atas: kategori memasok
   * awalan kode SKU dan menentukan pengelompokan katalog, jadi siapa yang boleh
   * mengubahnya adalah pertanyaan tersendiri — bukan akibat sampingan izin produk.
   */
  CATEGORY_CREATE: "category:create",
  CATEGORY_READ: "category:read",
  CATEGORY_UPDATE: "category:update",
  CATEGORY_DELETE: "category:delete",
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
  /**
   * Mutasi stok MANUAL (`POST /stock/movements`) — tanpa dokumen: `docNo` & `refId`
   * sengaja null. Karena itu ia praktis "boleh mengarang saldo stok tanpa jejak yang
   * bisa dilacak balik", dan dokumen yang punya wujud sendiri (muat van, batch
   * produksi, titip, cargo) TIDAK boleh menumpang di sini — masing-masing keluarga
   * sendiri (V003 §9.10/§9.11).
   */
  STOCK_MOVEMENT: "stock:movement",
  STOCK_OPNAME: "stock:opname",
  STOCK_VIEW: "stock:view",
  /** Dokumen sendiri (`stock.production_batches` ber-`doc_no`) → izin sendiri. */
  PRODUCTION_BATCH_CREATE: "production_batch:create",
  // Trip & field sales
  TRIP_CREATE: "trip:create",
  TRIP_CLOSE: "trip:close",
  /**
   * Sisi BACA trip — keluarga sendiri, sengaja BUKAN menumpang `trip:create`.
   *
   * Muat van adalah pekerjaan GUDANG (`POST /trips/{id}/van-loadings`,
   * `stock:movement`), dan gudang harus bisa memilih trip mana yang dimuat —
   * sementara membuat trip tetap wewenang Owner. Selama keduanya satu izin,
   * staf gudang tidak punya cara sah membaca daftar trip sama sekali dan layar
   * muat van tak punya pintu masuk (V003 §9.11).
   *
   * TIDAK diberikan ke SALES_STAFF: `GET /trips` tak menyaring per-pemilik dan
   * `GET /trips/{id}` membawa `summary` berisi kas & piutang seluruh trip. Sales
   * memakai `TRIP_READ_OWN` di bawah.
   */
  TRIP_READ: "trip:read",
  /**
   * Sisi baca trip SENDIRI (`GET /trips/current`) — pintu masuk aplikasi sales.
   *
   * Izin terpisah, bukan `trip:read` yang diberikan ke sales: kedua keberatan di
   * atas ditutup oleh BENTUK endpoint-nya — `salesUserId` datang dari token
   * (mustahil menanyakan trip orang lain) dan yang dibalas `Trip`, yang tak punya
   * `summary`. Tanpa ini mobile tak punya cara sah mengetahui trip mana yang
   * sedang dijalaninya, padahal seluruh mutasi lapangan membawa `tripId`.
   *
   * Action-nya `read_own`, bukan `read`: aturan seed V003 menyapu
   * `p.action IN (…, 'read')` untuk gudang & sales, jadi `read` di sini akan
   * terbagi ke gudang secara diam-diam.
   */
  TRIP_READ_OWN: "trip:read_own",
  /**
   * Muat van (`POST /trips/{id}/van-loadings`). Dulu `stock:movement` — izin yang juga
   * membuka mutasi manual tanpa dokumen, sehingga "boleh memuat van" diam-diam berarti
   * "boleh mengarang stok". Muat van menerbitkan dokumennya sendiri
   * (`trip.trip_van_loadings`), jadi keluarga sendiri (V003 §9.11).
   */
  VAN_LOADING_CREATE: "van_loading:create",
  /**
   * Riwayat muat van (`GET /trips/{id}/van-loadings`, V017).
   *
   * Bukan menumpang `trip:read` maupun `stock:view`. Terhadap `trip:read`: satu izin
   * menjaga dua sumber daya membuat hak membaca packing list mustahil dicabut tanpa
   * mencabut hak membaca daftar trip. Terhadap `stock:view`: saldo stok menjawab
   * pertanyaan LAIN — movement diagregasi per (produk, kondisi), jadi "178 pcs sanjai"
   * tak lagi menyebut Kardus A dan Kardus B, padahal label itulah yang dicocokkan orang
   * terhadap barang fisik. OWNER + WAREHOUSE_STAFF; sales cukup `stock:view`.
   */
  VAN_LOADING_READ: "van_loading:read",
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
  /**
   * Ditambahkan 23 Agu 2026 bersama `GET /balance-stock`.
   *
   * Keluarga izinnya SENDIRI, bukan menumpang `invoice:read` seperti `GET /quotations`:
   * menumpang membuat pencabutan akses balance kelak mustahil tanpa ikut mencabut akses
   * invoice, padahal keduanya menjawab pertanyaan yang berbeda.
   */
  BALANCE_STOCK_READ: "balance_stock:read",
  /**
   * Tukar barang (§11.5), 29 Agu 2026 — keluarga SENDIRI, dan sengaja BUKAN
   * `quotation:create` seperti yang sempat ditulis kontrak lama.
   *
   * Slip mengeluarkan barang jualan dari van untuk DITAGIHKAN; swap menukar barang yang
   * uangnya sudah masuk dan tidak menyentuh tagihan sama sekali. Izin yang dipakai bersama
   * membuat pencabutan salah satunya mustahil tanpa mencabut keduanya — dan yang lebih
   * mungkin dicabut owner justru swap, sebab ia satu-satunya jalur yang mengeluarkan barang
   * tanpa menerbitkan angka penjualan.
   */
  SWAP_CREATE: "swap:create",
  SWAP_READ: "swap:read",
  RECEIPT_CREATE: "receipt:create",
  /**
   * Mencatat pembayaran outlet yang masuk LANGSUNG ke rekening owner (`POST /receipts/office`),
   * di luar trip — transfer atau tunai yang diserahkan ke kantor, bukan ke sales di lapangan.
   *
   * Keluarga SENDIRI, sengaja bukan `receipt:create`: izin itu juga dipegang SALES_STAFF
   * (tersapu aturan `p.resource IN (…, 'receipt')` di V003). Uang yang masuk rekening owner
   * tak pernah lewat tangan sales dan tak ikut rekonsiliasi setorannya, jadi sales yang bisa
   * menerbitkan kuitansi kantor berarti bisa melunasi piutang atas nama uang yang tak pernah
   * ia pegang — dan selisihnya tak akan muncul di setoran mana pun. Ia OWNER-saja.
   */
  RECEIPT_CREATE_OFFICE: "receipt:create_office",
  /**
   * Membatalkan penerimaan uang yang salah dicatat — OWNER saja, sengaja terpisah dari
   * `receipt:create` yang dipegang sales: yang mencatat dan yang membatalkan bukan
   * orang yang sama.
   *
   * Alasannya bukan sekadar simetri: void TIDAK menggerakkan stok, jadi penyalahgunaannya
   * tak tertangkap opname van, dan rekonsiliasi setoran pun buta terhadapnya — setoran
   * yang seharusnya ikut turun sebesar receipt yang di-void.
   */
  RECEIPT_VOID: "receipt:void",
  /*
   * `WALK_IN_SALE_CREATE` DIHAPUS 26 Agu 2026. Penjualan walk-in tak lagi punya endpoint
   * sendiri: ia kunjungan ber-`kind = WALK_IN` yang memakai rantai `POST /activities` →
   * `/quotations` → `/receipts` → `/checkout`, seluruhnya berizin `activity:create` dan
   * `receipt:create` yang sudah dipegang sales. Izin tanpa endpoint tetap muncul di layar
   * Peran & Izin sebagai kemampuan yang bisa dicentang — kendali yang berbohong.
   */
  EXPENSE_CREATE: "expense:create",
  /**
   * Sisi BACA biaya trip. Dulu `GET /expenses` dijaga `expense:create`, yaitu izin
   * TULIS menjaga BACA — padahal yang MENCATAT adalah sales di lapangan sedangkan yang
   * MEMBACA rekapnya adalah owner di layar detail trip (V003 §9.11).
   */
  EXPENSE_READ: "expense:read",
  /**
   * Logistik lapangan (§6.2–§6.4) — resupply van di tengah rute. Tiga keluarga
   * TERPISAH: yang MENGAJUKAN (sales) dan yang MEMENUHI (gudang) bukan izin yang sama.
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
  /**
   * Kiriman cargo untuk trip SENDIRI — izin sales, menggantikan `CARGO_READ` yang
   * sempat dipegangnya (V003, 21 Agu 2026).
   *
   * `GET /cargo/shipments` tidak menyaring per-pemilik dan `tripId`-nya cuma query
   * param dari klien, jadi `cargo:read` di tangan sales berarti seluruh kiriman semua
   * sales bisa disapu dalam satu permintaan — termasuk catatan pengambilan dan selisih
   * terima milik orang lain. Pemegang izin ini dipaksa tersaring ke tripnya sendiri di
   * service, dan `tripId` tak pernah bisa melebarkan lingkupnya.
   *
   * Action-nya `read_own`, bukan `read`: aturan seed V003 menyapu
   * `p.action IN (…, 'read')` untuk gudang & sales, sehingga izin ber-action `read`
   * akan terbagi ke keduanya diam-diam. Polanya sama persis dengan `TRIP_READ_OWN`.
   */
  CARGO_READ_OWN: "cargo:read_own",
  TITIP_CREATE: "titip:create",
  TITIP_PICKUP: "titip:pickup",
  TITIP_READ: "titip:read",
  /**
   * Minta URL unggah berkas bukti (`POST /files/presign`, API_CONTRACT §17.1) —
   * melunasi TECH_DEBT T-13/T-17.
   *
   * Keluarga SENDIRI, sengaja bukan menumpang izin dokumen pemakainya
   * (`activity:create`, `receipt:create`, `expense:create`, `quotation:create`): satu
   * endpoint melayani LIMA jenis dokumen milik TIGA peran, jadi menumpang berarti
   * memilih salah satu dan menutup pintu bagi peran lain. Yang menjaga dokumennya tetap
   * izin dokumen itu sendiri — URL hasil unggah masih harus lolos validasi saat
   * dokumennya dikirim, jadi izin ini tidak pernah cukup untuk menempelkan bukti ke mana
   * pun.
   *
   * Action-nya `upload`, bukan `read`: aturan seed V003 menyapu
   * `p.action IN (…, 'read')` ke gudang & sales. Di sini ketiga peran memang diberi,
   * tetapi menamainya `read` membuat pemberiannya tampak seperti kelalaian alih-alih
   * keputusan.
   */
  FILE_UPLOAD: "file:upload",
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
