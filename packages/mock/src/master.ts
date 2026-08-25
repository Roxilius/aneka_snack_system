/** Fixtures master data BASE (ikut DTO backend). */
import type {
  Category,
  Outlet,
  Permission,
  PriceCode,
  PriceCodeItem,
  Product,
  Province,
  Role,
  Route,
  StockLocation,
  SyncPriceCodeItem,
  User,
} from "@anekasnack/types";
import { ALL_PERMISSIONS, type PermissionString } from "@anekasnack/constants";
import { IDS } from "./ids";

/**
 * Id provinsi diturunkan dari kode BPS supaya 38 baris di bawah tidak perlu 38 UUID
 * yang ditulis tangan — dan supaya nilainya sama persis di setiap kali proses jalan.
 */
const provinceId = (code: string): string => `a0000000-0000-4000-8000-0000000000${code}`;

/**
 * Seluruh 38 provinsi, sama dengan seed V002 — bukan hanya tiga wilayah operasi.
 * Jumlah inilah yang membuat dropdown provinsi benar-benar melewati ambang 6 item
 * dan memakai pencarian server, jadi mekanismenya teruji di mode mock.
 */
export const mockProvinces: Province[] = (
  [
    ["11", "Aceh"],
    ["12", "Sumatera Utara"],
    ["13", "Sumatera Barat"],
    ["14", "Riau"],
    ["15", "Jambi"],
    ["16", "Sumatera Selatan"],
    ["17", "Bengkulu"],
    ["18", "Lampung"],
    ["19", "Kepulauan Bangka Belitung"],
    ["21", "Kepulauan Riau"],
    ["31", "DKI Jakarta"],
    ["32", "Jawa Barat"],
    ["33", "Jawa Tengah"],
    ["34", "DI Yogyakarta"],
    ["35", "Jawa Timur"],
    ["36", "Banten"],
    ["51", "Bali"],
    ["52", "Nusa Tenggara Barat"],
    ["53", "Nusa Tenggara Timur"],
    ["61", "Kalimantan Barat"],
    ["62", "Kalimantan Tengah"],
    ["63", "Kalimantan Selatan"],
    ["64", "Kalimantan Timur"],
    ["65", "Kalimantan Utara"],
    ["71", "Sulawesi Utara"],
    ["72", "Sulawesi Tengah"],
    ["73", "Sulawesi Selatan"],
    ["74", "Sulawesi Tenggara"],
    ["75", "Gorontalo"],
    ["76", "Sulawesi Barat"],
    ["81", "Maluku"],
    ["82", "Maluku Utara"],
    ["91", "Papua Barat"],
    ["92", "Papua Barat Daya"],
    ["94", "Papua"],
    ["95", "Papua Selatan"],
    ["96", "Papua Tengah"],
    ["97", "Papua Pegunungan"],
  ] as const
).map(([code, name]) => ({ id: provinceId(code), code, name }));

export const mockCategories: Category[] = [
  { id: IDS.catKeripik, name: "Keripik", skuPrefix: "KRP", description: "Aneka keripik" },
  { id: IDS.catKerupuk, name: "Kerupuk", skuPrefix: "KRK", description: "Aneka kerupuk" },
];

export const mockProducts: Product[] = [
  {
    id: IDS.prodSanjai,
    sku: "KSB-100G",
    name: "Keripik Sanjai Balado 100g",
    categoryId: IDS.catKeripik,
    categoryName: "Keripik",
    basePrice: 12000,
    unit: "pcs",
    lowStockThreshold: 50,
    isActive: true,
  },
  {
    id: IDS.prodKarak,
    sku: "KKL-100G",
    name: "Karak Kaliang 100g",
    categoryId: IDS.catKerupuk,
    categoryName: "Kerupuk",
    basePrice: 10000,
    unit: "pcs",
    lowStockThreshold: 30,
    isActive: true,
  },
  {
    id: IDS.prodRendang,
    sku: "RDG-250G",
    name: "Rendang Kering 250g",
    categoryId: IDS.catKeripik,
    categoryName: "Keripik",
    basePrice: 25000,
    unit: "pcs",
    lowStockThreshold: 40,
    isActive: true,
  },
  {
    id: IDS.prodJangek,
    sku: "KJG-100G",
    name: "Kerupuk Jangek 100g",
    categoryId: IDS.catKerupuk,
    categoryName: "Kerupuk",
    basePrice: 14000,
    unit: "pcs",
    lowStockThreshold: 30,
    isActive: true,
  },
  {
    id: IDS.prodSanjaiBesar,
    sku: "KSB-500G",
    name: "Keripik Sanjai Balado 500g",
    categoryId: IDS.catKeripik,
    categoryName: "Keripik",
    basePrice: 48000,
    unit: "pcs",
    lowStockThreshold: 20,
    isActive: true,
  },
  {
    id: IDS.prodKarakBesar,
    sku: "KKL-200G",
    name: "Karak Kaliang 200g",
    categoryId: IDS.catKerupuk,
    categoryName: "Kerupuk",
    basePrice: 15000,
    unit: "pcs",
    lowStockThreshold: 30,
    isActive: true,
    description: "Varian kemasan besar. Kedaluwarsa 3 bulan sejak produksi.",
  },
  {
    id: IDS.prodTalas,
    sku: "KTL-200G",
    name: "Keripik Talas 200g",
    categoryId: IDS.catKeripik,
    categoryName: "Keripik",
    basePrice: 18000,
    unit: "pcs",
    lowStockThreshold: 30,
    isActive: true,
  },
  /**
   * Satu produk NONAKTIF disengaja: tanpa ini filter status di `/owner/products`
   * selalu memberi hasil yang sama untuk ketiga tab, sehingga bug penyaringan
   * tidak akan pernah terlihat saat mode mock.
   */
  {
    id: IDS.prodSanjaiPedas,
    sku: "KSP-250G",
    name: "Sanjai Pedas Daun Jeruk 250g",
    categoryId: IDS.catKeripik,
    categoryName: "Keripik",
    basePrice: 27500,
    unit: "pcs",
    lowStockThreshold: 30,
    isActive: false,
  },
  {
    id: IDS.prodRendangBesar,
    sku: "RDG-500G",
    name: "Rendang Kering 500g",
    categoryId: IDS.catKeripik,
    categoryName: "Keripik",
    basePrice: 47000,
    unit: "pcs",
    lowStockThreshold: 20,
    isActive: true,
  },
];

export const mockOutlets: Outlet[] = [
  {
    id: IDS.outletSumber,
    code: "OL-001",
    name: "Toko Sumber Rejeki",
    address: "Jl. Cut Nyak Dien No. 12",
    city: "Banda Aceh",
    provinceId: IDS.provAceh,
    provinceName: "Aceh",
    priceCodeId: IDS.priceGrosir,
    priceCodeName: "Harga Grosir",
    contactPerson: "Bu Aisyah",
    contactPhone: "+628333222111",
    latitude: 5.5483,
    longitude: 95.3238,
    status: "ACTIVE",
    createdAt: "2026-05-01T08:00:00",
    approvedAt: "2026-05-01T09:00:00",
    approvalNotes: "Verifikasi lapangan OK",
  },
  {
    id: IDS.outletMaju,
    code: "OL-002",
    name: "Toko Maju Jaya",
    address: "Jl. Sudirman No. 5",
    city: "Medan",
    provinceId: IDS.provSumut,
    provinceName: "Sumatera Utara",
    priceCodeId: IDS.priceEceran,
    priceCodeName: "Harga Eceran",
    contactPerson: "Pak Ucok",
    contactPhone: "+628111000222",
    status: "PENDING_APPROVAL",
    createdAt: "2026-05-20T08:00:00",
    approvedAt: null,
    approvalNotes: null,
  },
  {
    id: IDS.outletGrosir,
    code: "OL-003",
    name: "Grosir Payakumbuh Jaya",
    address: "Jl. Soekarno Hatta No. 88",
    city: "Payakumbuh",
    provinceId: IDS.provSumbar,
    provinceName: "Sumatera Barat",
    priceCodeId: IDS.priceGrosir,
    priceCodeName: "Harga Grosir",
    contactPerson: "Pak Zul",
    contactPhone: "+628126677001",
    status: "ACTIVE",
    createdAt: "2026-03-12T08:00:00",
    approvedAt: "2026-03-12T10:00:00",
    approvalNotes: null,
  },
  {
    id: IDS.outletAmbun,
    code: "OL-004",
    name: "Kios Ambun Pagi",
    address: "Jl. Raya Bukittinggi No. 3",
    city: "Bukittinggi",
    provinceId: IDS.provSumbar,
    provinceName: "Sumatera Barat",
    // SENGAJA tanpa price code: jalur "seluruh produk memakai harga dasar" harus bisa
    // dilihat di layar tanpa menyunting fixture lebih dulu.
    priceCodeId: null,
    priceCodeName: null,
    contactPerson: "Uni Yen",
    contactPhone: "+628126677002",
    status: "ACTIVE",
    createdAt: "2026-07-03T08:00:00",
    approvedAt: "2026-07-03T09:00:00",
    approvalNotes: null,
  },
];

/**
 * Price code — daftar harga bernama (§4.6). Tiga baris, dan ketiganya punya peran:
 * A dipakai 2 outlet, B dipakai 1, C belum dipakai siapa pun sehingga satu-satunya
 * yang aman dihapus — tanpa itu dialog hapus tak pernah bisa dicoba di mode mock.
 *
 * `itemCount`/`outletCount` di sini hanya nilai AWAL; route mock menghitung ulang
 * keduanya dari state, persis seperti backend (angka agregat selalu dari server).
 */
export const mockPriceCodes: PriceCode[] = [
  {
    id: IDS.priceGrosir,
    code: "A",
    name: "Harga Grosir",
    description: "Toko yang mengambil dalam jumlah besar — di bawah harga dasar",
    isActive: true,
    itemCount: 3,
    outletCount: 2,
    createdAt: "2026-03-01T08:00:00",
  },
  {
    id: IDS.priceEceran,
    code: "B",
    name: "Harga Eceran",
    description: "Kios & warung yang menjual satuan — di atas harga dasar",
    isActive: true,
    itemCount: 4,
    outletCount: 1,
    createdAt: "2026-03-01T08:00:00",
  },
  {
    id: IDS.pricePromo,
    code: "C",
    name: "Harga Promo",
    description: "Belum dipakai — dipersiapkan untuk bazar akhir tahun",
    isActive: true,
    itemCount: 0,
    outletCount: 0,
    createdAt: "2026-07-20T08:00:00",
  },
];

const priceItem = (
  code: PriceCode,
  product: Product,
  price: number,
): PriceCodeItem => ({
  priceCodeId: code.id,
  priceCodeCode: code.code,
  priceCodeName: code.name,
  productId: product.id,
  productSku: product.sku,
  productName: product.name,
  price,
});

const byId = (id: string): Product => mockProducts.find((p) => p.id === id) as Product;

/** `noUncheckedIndexedAccess` — indeks literal di bawah memang selalu ada. */
const codeAt = (index: number): PriceCode => mockPriceCodes[index] as PriceCode;

/**
 * Isi price code SENGAJA tidak lengkap (9 produk, tak satu code pun memuat semuanya):
 * produk yang tak terdaftar memakai `basePrice`, dan justru jalur fallback itulah yang
 * paling mudah luput terlihat kalau setiap code diisi penuh.
 */
export const mockPriceCodeItems: PriceCodeItem[] = [
  // A · grosir — di BAWAH harga dasar.
  priceItem(codeAt(0), byId(IDS.prodSanjai), 11000),
  priceItem(codeAt(0), byId(IDS.prodKarak), 9000),
  priceItem(codeAt(0), byId(IDS.prodKarakBesar), 13500),
  // B · eceran — di ATAS harga dasar; sebagian produknya sengaja berbeda dari A.
  priceItem(codeAt(1), byId(IDS.prodKarak), 11500),
  priceItem(codeAt(1), byId(IDS.prodKarakBesar), 16000),
  priceItem(codeAt(1), byId(IDS.prodRendang), 27500),
  // Sama persis dengan harga dasar — layar harus menuliskannya "sama", bukan selisih 0.
  priceItem(codeAt(1), byId(IDS.prodTalas), 18000),
];

/**
 * Isi price code seperti yang dibawa `/sync/pull` (§15.1) — PROYEKSI dari
 * `mockPriceCodeItems`, bukan daftar kedua yang bisa menyimpang darinya.
 *
 * Menggantikan `mockOutletPrices`, yang dulu meratakan harga per (outlet, produk).
 * Bentuk rata itu dicabut bersama T-3: ukurannya (jumlah outlet × jumlah produk), dan
 * aturan fallback §4.6 kini dijalankan di perangkat lewat `createPriceResolver`
 * (`@anekasnack/calc`) memakai `Outlet.priceCodeId` sebagai kunci.
 */
export const mockSyncPriceCodeItems: SyncPriceCodeItem[] = mockPriceCodeItems.map(
  ({ priceCodeId, productId, price }) => ({ priceCodeId, productId, price }),
);

/**
 * Rute TANPA angka agregat.
 *
 * `outletCount`/`tripCount` sengaja tidak ikut di fixture: keduanya DIHITUNG dari state
 * oleh mock-store, meniru query agregat backend. Menuliskannya di sini berarti dua
 * sumber kebenaran yang bisa menyimpang diam-diam — persis bug yang ingin dicegah oleh
 * aturan "angka agregat selalu dari BE".
 */
export type RouteSeed = Omit<Route, "outletCount" | "tripCount">;

/**
 * Sebarannya mengikuti seed SQL (V006): SELURUH outlet masuk Rute Aceh, ditambah satu
 * rute kedua yang sengaja KOSONG dan tak dipakai trip mana pun.
 *
 * Yang disamakan adalah BENTUKNYA, bukan angkanya: seed menaruh 5 outlet, fixture ini
 * hanya punya 4 — menambah outlet kelima akan merembet ke fixture invoice, piutang, dan
 * kunjungan yang sebarannya sudah dirancang menyentuh tiap keadaan kartu.
 *
 * Rute kedua ada supaya dua jalur bisa dicoba tanpa menyiapkan data lebih dulu:
 * penyusun urutan dalam keadaan kosong, dan hapus rute yang BERHASIL — Rute Aceh
 * selalu ditolak selama `mockActiveTrip` masih berjalan di sana.
 *
 * `outletCount`/`tripCount` TIDAK ditulis di sini: mock-store menghitungnya dari state
 * setiap kali dibaca, meniru query agregat backend (lihat `withRouteCounts`).
 */
export const mockRoutes: RouteSeed[] = [
  {
    id: IDS.routeAceh,
    name: "Rute Aceh",
    description: "Banda Aceh – Medan",
    outlets: [
      { outletId: IDS.outletSumber, outletName: "Toko Sumber Rejeki", sequenceOrder: 1 },
      { outletId: IDS.outletMaju, outletName: "Toko Maju Jaya", sequenceOrder: 2 },
      { outletId: IDS.outletGrosir, outletName: "Grosir Payakumbuh Jaya", sequenceOrder: 3 },
      { outletId: IDS.outletAmbun, outletName: "Kios Ambun Pagi", sequenceOrder: 4 },
    ],
  },
  {
    id: IDS.routeSumbar,
    name: "Rute Sumbar",
    description: "Padang – Bukittinggi – Payakumbuh",
    outlets: [],
  },
];

/**
 * Lokasi stok — sumber `GET /stock/locations` (§5.5), dan tanpanya form "Buat trip"
 * tidak bisa mengisi dropdown van sama sekali.
 *
 * `CARGO_IN_TRANSIT` ikut di-seed meski tak pernah dipilih pengguna: `POST /cargo/shipments`
 * memindahkan stok gudang KE lokasi itu, jadi tanpa barisnya kiriman cargo tidak punya
 * tujuan. `CARGO_TITIP` sebaliknya normalnya LAHIR bersama dokumennya (server
 * membuat-atau-menemukannya dari `titipPlace`); yang ada di sini hanya satu yang sudah
 * terlanjur dipakai fixture titip.
 */
export const mockLocations: StockLocation[] = [
  { id: IDS.locWarehouse, name: "Gudang Utama", type: "WAREHOUSE", ownerUserId: null, isActive: true },
  { id: IDS.locVan, name: "Van Aceh", type: "VAN", ownerUserId: IDS.userSales, isActive: true },
  {
    id: IDS.locCargoTransit,
    name: "Cargo Dalam Perjalanan",
    type: "CARGO_IN_TRANSIT",
    ownerUserId: null,
    isActive: true,
  },
  {
    id: IDS.locTitipLoket,
    name: "Loket Sentral Bireuen",
    type: "CARGO_TITIP",
    ownerUserId: null,
    isActive: true,
  },
];

/**
 * Katalog izin sebagai OBJEK — sumber `GET /permissions` & isi `GET /roles` (§4.2).
 *
 * Diturunkan dari `ALL_PERMISSIONS` (`@anekasnack/constants`, mirror seed V002) alih-alih
 * ditulis ulang: daftar yang disalin tangan akan menyimpang diam-diam begitu backend
 * menambah satu izin, dan layar Pengguna adalah tempat penyimpangan itu paling tak
 * terlihat — izin yang hilang cuma berarti satu baris yang tidak pernah muncul.
 *
 * Id-nya diturunkan dari urutan supaya stabil antar proses (pola `provinceId()` di atas).
 */
const permissionId = (index: number): string =>
  `12000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;

export const mockPermissions: Permission[] = ALL_PERMISSIONS.map((value, index) => {
  const [resource = "", action = ""] = value.split(":");
  return {
    id: permissionId(index),
    resource,
    action,
    // Deskripsi seadanya: seed backend punya kalimat Inggris per izin, tapi layar ini
    // tak pernah menampilkannya — yang dipakai hanya `resource:action`.
    description: `${action} ${resource}`,
  };
});

const permissionsOf = (values: readonly string[]): Permission[] =>
  mockPermissions.filter((p) => values.includes(`${p.resource}:${p.action}`));

/**
 * Izin per role — SALINAN PERSIS hasil `V003__seed_initial_auth_data.sql`, bukan daftar
 * pendek yang "kira-kira cukup untuk layar yang ada sekarang".
 *
 * Dulu keduanya berisi 6 izin pilihan tangan sementara seed memberi 16 dan 24. Selisih
 * itu tidak pernah menggagalkan apa pun — gejalanya hanya menu yang tak muncul di mode
 * mock (gudang tak pernah melihat Opname karena `stock:opname` tak ada di sini), dan
 * baru ketahuan setelah beralih ke backend nyata dan menu itu tiba-tiba ada. Mode mock
 * yang tidak mereproduksi visibilitas mode nyata membuat pengujian RBAC di sini
 * kehilangan artinya, jadi daftarnya dibuat lengkap meski layarnya belum semua ada.
 *
 * Urutannya mengikuti urutan grant di V003 supaya perbandingan berkas-ke-berkas mudah.
 */

/**
 * V003:70-78 + :136-139 — resource `stock`, `product`, `outlet` KECUALI approve & delete,
 * plus `route:read`, dashboard gudang, dan notifikasi low-stock.
 * V003:187-193 menambah sisi PEMENUHAN logistik: menanggapi top-up & mengirim cargo.
 * V003 §9.11 menambah enam izin hasil pemisahan per domain — lihat blok grant di sana.
 */
const WAREHOUSE_PERMISSIONS = [
  // BACA-SAJA atas master data sejak 13 Agu 2026 (V003, amandemen PRD FR-MD-02).
  // `outlet:create/update`, `product:create/update`, dan `category:create/update`
  // DICABUT — fixture ini sempat tertinggal memegang keenamnya, sehingga mode mock
  // memajang tombol Tambah/Ubah yang mode nyata balas 403. Fixture izin yang lebih
  // longgar daripada seed bukan sekadar tak akurat: ia menyembunyikan justru gating
  // yang sedang diuji.
  "outlet:read",
  "route:read",
  "product:read",
  "category:read",
  "stock:movement",
  "stock:opname",
  "stock:view",
  "dashboard:view_warehouse",
  "notification:read",
  "topup:fulfill",
  "topup:read",
  "cargo:create",
  "cargo:read",
  // §9.11 — memilih trip yang dimuat, memuat vannya, mencatat batch produksi.
  "trip:read",
  "van_loading:create",
  // Gudang harus tahu van sudah berisi apa sebelum memuat susulan; tanpa ini layar
  // muat van hanya bisa menampilkan kotak kosong.
  "van_loading:read",
  "production_batch:create",
  // §9.12 (21 Agu 2026) — memotret bukti kiriman cargo & selisih terima.
  "file:upload",
] as const satisfies readonly PermissionString[];

/**
 * V003:85-97 + :142-145 — alur penjualan lapangan. Yang khas dan sengaja:
 * `outlet:create` ADA (outlet buatan sales lahir `PENDING_APPROVAL` menunggu owner —
 * tanpa ini aturan status-menurut-role mustahil diuji di mode mock, sebab tak ada peran
 * non-owner yang bisa membuat outlet); `price_code:*` TIDAK ADA (sync/pull mengirim harga yang sudah diratakan server).
 * V003:196-203 + :210-213 menambah sisi LAPANGAN logistik dan `stock:view` untuk
 * membaca sisa muatan van.
 */
const SALES_PERMISSIONS = [
  "outlet:create",
  "outlet:read",
  "route:read",
  "product:read",
  "activity:create",
  "activity:cancel",
  "activity:read",
  "invoice:read",
  "quotation:create",
  "balance_stock:create",
  "balance_stock:read",
  "receipt:create",
  "walk_in_sale:create",
  "expense:create",
  "dashboard:view_sales",
  "notification:read",
  "stock:view",
  "topup:create",
  "topup:read",
  "cargo:pickup",
  // Sengaja BUKAN `cargo:read` (dicabut 21 Agu 2026): yang itu tak menyaring
  // per-pemilik, dan `tripId`-nya cuma query param — satu sales bisa menyapu kiriman
  // seluruh sales, berikut catatan & selisih penerimaan mereka.
  "cargo:read_own",
  "titip:create",
  "titip:pickup",
  "titip:read",
  // §9.11 — membaca kategori (katalog produk di mobile) dan membaca biaya yang
  // dicatatnya sendiri. Keduanya dulu ikut lewat `product:read` / `expense:create`.
  "category:read",
  "expense:read",
  // §9.11 (13 Agu 2026) — `GET /trips/current`, pintu masuk aplikasi sales.
  // Sengaja BUKAN `trip:read`: yang itu tak menyaring per-pemilik dan detailnya
  // membawa kas & piutang seluruh trip.
  "trip:read_own",
  // §9.12 (21 Agu 2026) — memotret bukti kunjungan, FOC, transfer, swap, struk biaya.
  "file:upload",
] as const satisfies readonly PermissionString[];

/**
 * Peran BESERTA izinnya sebagai objek — sumber `GET /roles` (§4.2).
 *
 * Bentuknya sengaja berbeda dari `user.role` di bawah (array STRING): tiap respons
 * backend HOMOGEN, dan `Role.permissions: string[] | Permission[]` memang heterogen
 * antar-jalur. Menyeragamkannya di sini akan menyembunyikan salah satu bentuk sampai
 * mode backend nyata dipakai.
 */
export const mockRoles: Role[] = [
  {
    id: IDS.roleOwner,
    name: "OWNER",
    description: "Pemilik UMKM, full access",
    // Seed backend memberi OWNER SELURUH permission (V002:64, `roles CROSS JOIN
    // permissions`) — bukan daftar pendek yang ditulis tangan.
    permissions: mockPermissions,
  },
  {
    id: IDS.roleWarehouse,
    name: "WAREHOUSE_STAFF",
    description: "Staf gudang: stok, produksi, muat van",
    permissions: permissionsOf(WAREHOUSE_PERMISSIONS),
  },
  {
    id: IDS.roleSales,
    name: "SALES_STAFF",
    description: "Sales lapangan: kunjungan, penjualan, penagihan",
    permissions: permissionsOf(SALES_PERMISSIONS),
  },
];

export const mockUsers: User[] = [
  {
    id: IDS.userOwner,
    email: "owner@anekasnack.com",
    fullName: "Rosneti",
    phone: "+6285263802737",
    role: { id: IDS.roleOwner, name: "OWNER", permissions: [...ALL_PERMISSIONS] },
    isActive: true,
    // `null`, bukan field yang hilang: begitulah Jackson menyerialkan `lastLoginAt`
    // milik akun yang belum pernah dipakai (§4.1) — dan layar menulisnya "belum
    // pernah login", bukan "—" yang ambigu.
    lastLoginAt: null,
    createdAt: "2026-01-02T08:00:00",
  },
  {
    id: IDS.userWarehouse,
    email: "warehouse@anekasnack.com",
    fullName: "Masyhur Tanjung",
    phone: null,
    role: {
      id: IDS.roleWarehouse,
      name: "WAREHOUSE_STAFF",
      permissions: [...WAREHOUSE_PERMISSIONS],
    },
    isActive: true,
    lastLoginAt: "2026-08-09T07:40:00",
    createdAt: "2026-01-02T08:05:00",
  },
  {
    id: IDS.userSales,
    email: "sales@anekasnack.com",
    fullName: "Fajri Khairan Masti",
    phone: "+6281266554433",
    role: { id: IDS.roleSales, name: "SALES_STAFF", permissions: [...SALES_PERMISSIONS] },
    isActive: true,
    lastLoginAt: "2026-08-10T06:12:00",
    createdAt: "2026-01-02T08:10:00",
  },
];
