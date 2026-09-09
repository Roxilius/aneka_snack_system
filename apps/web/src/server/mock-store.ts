import "server-only";
import {
  mockActivities,
  mockCargoShipments,
  mockCategories,
  mockExpenses,
  mockLocations,
  mockOutlets,
  mockOutstandingInvoices,
  mockPermissions,
  mockPriceCodeItems,
  mockPriceCodes,
  mockProductOutflows,
  mockProducts,
  mockProductionBatches,
  mockProvinces,
  mockRoles,
  mockRoutes,
  mockStockBalances,
  mockStockMovements,
  mockStockTitips,
  mockTopupRequests,
  mockTrips,
  mockUsers,
  mockVanLoadings,
  type RouteSeed,
} from "@anekasnack/mock";
import type {
  Activity,
  CargoPickup,
  CargoShipment,
  Expense,
  ExpenseCategory,
  ExpenseListSummary,
  Invoice,
  PackingListItem,
  Permission,
  Receivable,
  Role,
  Route,
  RouteOutlet,
  StockCondition,
  StockLocation,
  StockLocationType,
  StockTitip,
  StockTitipItem,
  TitipPickup,
  TitipPlaceType,
  TopupRequest,
  Trip,
  TripDetail,
  TripStatus,
  TripSummary,
  SalesSummary,
  Category,
  Outlet,
  PriceCode,
  PriceCodeItem,
  Product,
  ProductForecast,
  ProductionBatch,
  Province,
  StockBalance,
  StockMovement,
  User,
  VanLoading,
} from "@anekasnack/types";

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║  KLASTER MOCK — HAPUS SAAT BACKEND SIAP (isi API_BASE_URL).                  ║
 * ║  SATU-SATUNYA state mock persisten (via globalThis, tahan HMR dev).          ║
 * ║  Hanya route handler `src/app/api/**` yang boleh mengimpor file ini.         ║
 * ║  Password seed & data BASE (@anekasnack/mock) terisolasi di sini.            ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

/** Password akun seed (§5.2 / migration DB). Mock-only. */
export const MOCK_SEED_PASSWORD = "password123";

interface MockDb {
  products: Product[];
  /**
   * SKU milik produk yang sudah dihapus. Ada karena di DB `sku` UNIQUE **global**,
   * termasuk baris ter-soft-delete (§4.4) — tanpa jejak ini, mode mock akan menerima
   * SKU daur ulang yang backend tolak, dan jebakan yang justru diperingatkan dialog
   * hapus tidak akan pernah bisa dicoba sebelum rilis.
   */
  deletedSkus: string[];
  categories: Category[];
  users: User[];
  /**
   * Email milik user yang sudah dihapus. Ada karena `users.email` UNIQUE **global**
   * termasuk baris ter-soft-delete (DB_SCHEMA §3.1) — dan backend sengaja memakai
   * query native (`existsByEmailIncludingDeleted`) agar constraint itu terasa sebagai
   * 409, bukan meledak jadi 500. Tanpa jejak ini mode mock akan menerima email daur
   * ulang yang backend tolak, dan justru itulah jebakan yang diperingatkan dialog hapus.
   */
  deletedEmails: string[];
  /**
   * Password per user — MOCK-ONLY, plain text dan memang begitu: tak ada gunanya
   * mem-bcrypt di sini, dan menyimpannya membuat jalur reset/ganti password bisa
   * benar-benar dicoba (login dengan password lama HARUS gagal setelahnya).
   */
  passwords: Record<string, string>;
  /**
   * Sesi web: sid acak → userId, padanan `web:session:<sid>` di Redis.
   *
   * Sebelum ini cookie `asnack_sid` BERISI userId sehingga "sesi" tak punya wujud —
   * dan akibatnya konsekuensi yang paling penting dari ganti/reset password (sesi lama
   * mati) mustahil dibuktikan di mode mock. Layar menjanjikannya di dialog; mock yang
   * tidak bisa menunjukkannya berarti janji itu baru teruji setelah rilis.
   */
  sessions: Record<string, string>;
  outlets: Outlet[];
  priceCodes: PriceCode[];
  priceCodeItems: PriceCodeItem[];
  /** Tanpa angka agregat: `outletCount`/`tripCount` dihitung saat dibaca. */
  routes: RouteSeed[];
  /**
   * BISA DITULIS sejak modul trip digarap (12 Agu 2026) — sebelumnya baca-saja.
   * Membuat trip, memuat vannya, dan menutupnya semuanya mengubah array ini, jadi
   * "Dipakai trip" pada daftar rute ikut hidup tanpa perlakuan khusus.
   */
  trips: Trip[];
  /**
   * Lokasi stok (§5.5). Bisa BERTAMBAH saat runtime: menitipkan barang di tempat yang
   * belum pernah dipakai MELAHIRKAN lokasi `CARGO_TITIP` baru — itulah perilaku
   * `StockClient.findOrCreateTitipLocation` di backend, dan mock yang memakai daftar
   * tetap akan menolak penitipan pertama di setiap tempat baru.
   */
  stockLocations: StockLocation[];
  vanLoadings: VanLoading[];
  cargoShipments: CargoShipment[];
  topupRequests: TopupRequest[];
  stockTitips: StockTitip[];
  expenses: Expense[];
  /**
   * Penghitung nomor dokumen per awalan — padanan `platform.document_sequences`.
   * Ada supaya dokumen yang lahir di mode mock punya nomor yang tak pernah bentrok,
   * sama seperti `DocumentNumberClient.next(prefix)`.
   */
  docSequences: Record<string, number>;
  invoices: Invoice[];
  activities: Activity[];
  stockBalances: StockBalance[];
  stockMovements: StockMovement[];
  productionBatches: ProductionBatch[];
  /*
   * Tidak ada `productForecasts` di sini, dan itu disengaja: forecast DITURUNKAN dari
   * produk + saldo + arus keluar setiap kali diminta (lihat `listProductForecasts`),
   * bukan disimpan sebagai baris jadi. Baris jadi tak bisa menjawab `?period=`.
   */
}

const g = globalThis as unknown as { __anekasnackMockDb?: MockDb };

function db(): MockDb {
  if (!g.__anekasnackMockDb) {
    g.__anekasnackMockDb = {
      products: mockProducts.map((p) => ({ ...p })),
      deletedSkus: [],
      categories: mockCategories.map((c) => ({ ...c })),
      users: mockUsers.map((u) => ({ ...u })),
      deletedEmails: [],
      passwords: Object.fromEntries(mockUsers.map((u) => [u.id, MOCK_SEED_PASSWORD])),
      sessions: {},
      outlets: mockOutlets.map((o) => ({ ...o })),
      priceCodes: mockPriceCodes.map((c) => ({ ...c })),
      priceCodeItems: mockPriceCodeItems.map((i) => ({ ...i })),
      // Susunan outlet ikut disalin (bukan hanya rutenya): menyunting urutan mengganti
      // array itu, dan berbagi array dengan fixture akan mengotori seluruh proses dev.
      routes: mockRoutes.map((r) => ({ ...r, outlets: r.outlets.map((o) => ({ ...o })) })),
      trips: mockTrips.map((t) => ({ ...t })),
      stockLocations: mockLocations.map((l) => ({ ...l })),
      // Baris `items` ikut disalin dalam: menyunting packing list mengganti array itu,
      // dan berbagi array dengan fixture akan mengotori seluruh proses dev.
      vanLoadings: mockVanLoadings.map((v) => ({ ...v, items: v.items.map((i) => ({ ...i })) })),
      cargoShipments: mockCargoShipments.map((c) => ({ ...c, items: c.items.map((i) => ({ ...i })) })),
      topupRequests: mockTopupRequests.map((t) => ({ ...t, items: t.items.map((i) => ({ ...i })) })),
      stockTitips: mockStockTitips.map((t) => ({ ...t, items: t.items.map((i) => ({ ...i })) })),
      expenses: mockExpenses.map((e) => ({ ...e })),
      // Mulai dari 900000 seperti seed backend (TECH_DEBT T-7) — nomor pertama yang
      // terbit di mode mock karena itu 900001, sama dengan mode nyata.
      docSequences: {},
      invoices: mockOutstandingInvoices.map((i) => ({ ...i })),
      activities: mockActivities.map((a) => ({ ...a })),
      stockBalances: mockStockBalances.map((b) => ({ ...b })),
      stockMovements: mockStockMovements.map((m) => ({ ...m })),
      productionBatches: mockProductionBatches.map((b) => ({ ...b })),
    };
  }
  return g.__anekasnackMockDb;
}

// ── Users (auth) ─────────────────────────────────────────────────────────────
export const listUsers = (): User[] => db().users;
export const findUserById = (id: string): User | undefined => db().users.find((u) => u.id === id);
export const findUserByEmail = (email: string): User | undefined =>
  db().users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());

/**
 * Keterpakaian email seperti constraint DB: **menembus baris yang sudah dihapus**
 * (§4.1 + DB_SCHEMA §3.1). Berbeda dari kode outlet yang boleh didaur ulang — dan
 * itulah kenapa dialog hapus user menyebut "emailnya tidak bisa dipakai lagi".
 *
 * `exceptId` dipakai jalur UPDATE: email user itu sendiri tentu sudah ada di tabel,
 * jadi tanpa pengecualian ini setiap penyimpanan akan ditolak 409 oleh dirinya sendiri.
 */
export function userEmailTaken(email: string, exceptId?: string): boolean {
  const target = email.trim().toLowerCase();
  if (db().deletedEmails.some((e) => e.toLowerCase() === target)) return true;
  return db().users.some((u) => u.id !== exceptId && u.email.toLowerCase() === target);
}

export function insertUser(user: User, password: string): User {
  // `unshift`: daftar backend default `createdAt,desc`, jadi user baru muncul di puncak.
  db().users.unshift(user);
  db().passwords[user.id] = password;
  return user;
}

export function updateUserRow(id: string, patch: Partial<User>): User | undefined {
  const idx = db().users.findIndex((u) => u.id === id);
  if (idx < 0) return undefined;
  db().users[idx] = { ...db().users[idx], ...patch, id };
  return db().users[idx];
}

/** Soft delete: baris hilang dari daftar, emailnya tetap terpakai SELAMANYA (§4.1). */
export function deleteUser(id: string): boolean {
  const target = db().users.find((u) => u.id === id);
  if (!target) return false;
  db().deletedEmails.push(target.email);
  db().users = db().users.filter((u) => u.id !== id);
  delete db().passwords[id];
  // Akun yang dihapus tak boleh menyisakan sesi hidup — di backend sesinya memang
  // ikut mati karena /auth/me tak lagi menemukan usernya.
  deleteSessionsOfUser(id);
  return true;
}

// ── Password (mock-only) ─────────────────────────────────────────────────────
export const passwordMatches = (userId: string, plain: string): boolean =>
  db().passwords[userId] === plain;

export function setPassword(userId: string, plain: string): void {
  db().passwords[userId] = plain;
}

// ── Sesi web (padanan `web:session:<sid>` di Redis) ──────────────────────────
export function createSession(userId: string): string {
  // Sid acak, BUKAN userId: tanpa itu "cabut sesi" tidak punya arti apa pun karena
  // setiap orang yang tahu id user otomatis memegang sesinya.
  const sid = crypto.randomUUID().replace(/-/g, "");
  db().sessions[sid] = userId;
  return sid;
}

export const userIdOfSession = (sid: string): string | undefined => db().sessions[sid];

export function deleteSession(sid: string): void {
  delete db().sessions[sid];
}

/**
 * Cabut seluruh sesi milik satu user — dipakai reset/ganti password (§4.1).
 * `exceptSid` dipertahankan saat user mengganti passwordnya sendiri, supaya ia tidak
 * terlempar keluar oleh aksinya sendiri (padanan `WebSessionService.deleteAllForUser`).
 */
export function deleteSessionsOfUser(userId: string, exceptSid?: string): void {
  for (const [sid, owner] of Object.entries(db().sessions)) {
    if (owner === userId && sid !== exceptSid) delete db().sessions[sid];
  }
}

// ── Role & permission (§4.2, baca-saja) ──────────────────────────────────────
/**
 * Tidak disalin ke `db()`: tak ada satu pun route mock yang mengubahnya, jadi ia konstanta —
 * persis seperti provinsi di atas.
 *
 * **Layarnya SUDAH ada sejak 9 Sep 2026** (`/owner/roles`, UC-O-14); yang sengaja tidak
 * dibuat adalah mock `PUT /roles/{id}/permissions`, mengikuti aturan 13 Agu 2026 (fitur
 * baru langsung ke backend nyata). Akibatnya yang diterima sadar: dengan `API_BASE_URL`
 * kosong, daftar dan matriks izin tetap terbaca dari sini tetapi Simpan membalas 404.
 * Bila mock itu suatu saat dibuat, `roleSummaryOf` di bawah adalah satu-satunya titik yang
 * menjaga izin di `/users` dan `/auth/me` tetap sejalan dengannya.
 */
export const listRoles = (): Role[] => mockRoles;
export const findRole = (id: string): Role | undefined => mockRoles.find((r) => r.id === id);
export const listPermissions = (): Permission[] => mockPermissions;

/**
 * Peran dalam bentuk yang dipakai `UserResponse.RoleSummary`: `permissions` sebagai
 * array STRING `resource:action`, bukan objek.
 *
 * Penerjemahan ini memang milik mock-store, bukan route: `/users` dan `/roles` mengirim
 * BENTUK YANG BERBEDA dari data yang sama, dan menaruh konversinya di satu tempat
 * mencegah salah satu jalur diam-diam mengirim bentuk milik jalur lain — kesalahan yang
 * langsung mematikan seluruh gating RBAC karena `/auth/me` memakai bentuk string.
 */
export function roleSummaryOf(roleId: string): Role | undefined {
  const role = findRole(roleId);
  if (!role) return undefined;
  return {
    id: role.id,
    name: role.name,
    permissions: (role.permissions as Permission[]).map((p) => `${p.resource}:${p.action}`),
  };
}

// ── Categories ───────────────────────────────────────────────────────────────
export const listCategories = (): Category[] => db().categories;
export const findCategory = (id: string): Category | undefined =>
  db().categories.find((c) => c.id === id);

/**
 * Nama & awalan unik antar kategori AKTIF saja — meniru partial unique index
 * (`WHERE deleted_at IS NULL`). Berbeda dari SKU produk yang unik GLOBAL: awalan milik
 * kategori terhapus memang boleh dipakai lagi.
 */
export const categoryNameTaken = (name: string, exceptId?: string): boolean =>
  db().categories.some(
    (c) => c.id !== exceptId && c.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );

export const categoryPrefixTaken = (prefix: string, exceptId?: string): boolean =>
  db().categories.some(
    (c) => c.id !== exceptId && c.skuPrefix.toLowerCase() === prefix.trim().toLowerCase(),
  );

/** Turunkan awalan dari nama, bentrok diselesaikan dengan menambah angka (pola backend). */
export function deriveSkuPrefix(name: string, exceptId?: string): string {
  const base = name.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 3) || "PRD";
  if (!categoryPrefixTaken(base, exceptId)) return base;
  for (let suffix = 2; suffix <= 99; suffix++) {
    const candidate = `${base}${suffix}`;
    if (!categoryPrefixTaken(candidate, exceptId)) return candidate;
  }
  return base;
}

export function insertCategory(c: Category): Category {
  db().categories.push(c);
  return c;
}

export function updateCategoryRow(id: string, patch: Partial<Category>): Category | undefined {
  const idx = db().categories.findIndex((c) => c.id === id);
  if (idx < 0) return undefined;
  db().categories[idx] = { ...db().categories[idx], ...patch, id };
  return db().categories[idx];
}

/** Guard backend: kategori yang masih dipakai produk aktif tak boleh dihapus. */
export const categoryInUse = (id: string): boolean =>
  db().products.some((p) => p.categoryId === id);

export function deleteCategory(id: string): boolean {
  const before = db().categories.length;
  db().categories = db().categories.filter((c) => c.id !== id);
  return db().categories.length < before;
}

// ── Products ─────────────────────────────────────────────────────────────────
export const listProducts = (): Product[] => db().products;
export const findProduct = (id: string): Product | undefined =>
  db().products.find((p) => p.id === id);

/** Cek keterpakaian SKU seperti constraint DB: menembus baris yang sudah dihapus. */
export function skuTaken(sku: string, exceptProductId?: string): boolean {
  const target = sku.trim().toLowerCase();
  if (db().deletedSkus.some((s) => s.toLowerCase() === target)) return true;
  return db().products.some(
    (p) => p.id !== exceptProductId && p.sku.toLowerCase() === target,
  );
}

/**
 * Awalan kode SKU sebuah kategori. Membaca `skuPrefix` yang kini dikirim backend
 * (`categories.sku_prefix`); cadangan turunan-nama hanya untuk fixture lama yang
 * belum punya kolom itu.
 */
export function categorySkuPrefix(categoryId: string): string {
  const category = findCategory(categoryId);
  if (category?.skuPrefix) return category.skuPrefix;
  const name = category?.name ?? "PRD";
  return name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase().padEnd(3, "X");
}

export function nextSku(categoryId: string): string {
  const prefix = categorySkuPrefix(categoryId);
  const used = [...db().products.map((p) => p.sku), ...db().deletedSkus];
  const highest = used.reduce((max, sku) => {
    const match = new RegExp(`^${prefix}-(\\d{4})$`).exec(sku);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `${prefix}-${String(highest + 1).padStart(4, "0")}`;
}

export function insertProduct(p: Product): Product {
  db().products.unshift(p);
  return p;
}

export function updateProduct(id: string, patch: Partial<Product>): Product | undefined {
  const idx = db().products.findIndex((p) => p.id === id);
  if (idx < 0) return undefined;
  db().products[idx] = { ...db().products[idx], ...patch, id };
  return db().products[idx];
}

/** Soft delete: baris hilang dari daftar, SKU-nya tetap terpakai selamanya (§4.4). */
export function deleteProduct(id: string): boolean {
  const target = db().products.find((p) => p.id === id);
  if (!target) return false;
  db().deletedSkus.push(target.sku);
  db().products = db().products.filter((p) => p.id !== id);
  return true;
}

// ── Provinsi (referensi, baca-saja) ──────────────────────────────────────────
/** Tidak disalin ke `db()`: tak ada endpoint tulis, jadi tak ada yang bisa mengubahnya. */
export const listProvinces = (): Province[] => mockProvinces;
export const findProvince = (id: string): Province | undefined =>
  mockProvinces.find((p) => p.id === id);

// ── Outlet & harga ───────────────────────────────────────────────────────────
export const listOutlets = (): Outlet[] => db().outlets;
export const findOutlet = (id: string): Outlet | undefined =>
  db().outlets.find((o) => o.id === id);

/**
 * Kode outlet unik antar baris AKTIF, dan boleh KOSONG.
 *
 * Berbeda dari SKU produk yang unik global menembus soft delete: kode outlet memang
 * bisa dipakai ulang setelah outletnya dihapus (`outlets.code UNIQUE` biasa, bukan
 * partial index yang menyimpan jejak) — itulah sebabnya dialog hapus outlet TIDAK
 * mewarisi peringatan "kode terbakar" milik produk.
 */
export const outletCodeTaken = (code: string, exceptId?: string): boolean =>
  db().outlets.some(
    (o) => o.id !== exceptId && (o.code ?? "").toLowerCase() === code.trim().toLowerCase(),
  );

export function insertOutlet(o: Outlet): Outlet {
  // `unshift`: outlet baru muncul di puncak daftar, seperti produk — yang baru
  // didaftarkan sales adalah yang paling mungkin sedang dicari owner.
  db().outlets.unshift(o);
  return o;
}

export function updateOutletRow(id: string, patch: Partial<Outlet>): Outlet | undefined {
  const idx = db().outlets.findIndex((o) => o.id === id);
  if (idx < 0) return undefined;
  db().outlets[idx] = { ...db().outlets[idx], ...patch, id };
  return db().outlets[idx];
}

export function deleteOutlet(id: string): boolean {
  const before = db().outlets.length;
  db().outlets = db().outlets.filter((o) => o.id !== id);
  return db().outlets.length < before;
}

// ── Price code (§4.6) ────────────────────────────────────────────────────────
/**
 * Daftar harga bernama. Menggantikan harga per pasangan (outlet, produk): harga
 * ditetapkan per GOLONGAN pelanggan, dan outlet di-assign ke SATU code.
 *
 * `itemCount`/`outletCount` TIDAK dibaca dari fixture melainkan dihitung ulang dari
 * state di sini — meniru backend, yang menghitungnya lewat query agregat. Kalau mock
 * memakai angka yang tersimpan, menambah outlet di mode mock tak akan mengubah
 * "dipakai N outlet" dan bug perhitungan baru terlihat setelah pindah ke BE.
 */
export const priceCodeItemCount = (id: string): number =>
  db().priceCodeItems.filter((i) => i.priceCodeId === id).length;

export const priceCodeOutletCount = (id: string): number =>
  db().outlets.filter((o) => o.priceCodeId === id).length;

const withCounts = (code: PriceCode, items?: PriceCodeItem[]): PriceCode => ({
  ...code,
  itemCount: priceCodeItemCount(code.id),
  outletCount: priceCodeOutletCount(code.id),
  // `null` pada daftar, bukan field yang hilang — begitulah yang dikirim backend
  // (Jackson menyerialkan komponen record yang null). Mock yang menghilangkannya
  // sempat menyembunyikan skema `.optional()` yang salah: mode mock hijau, mode
  // backend nyata gagal validasi di SETIAP baris daftar.
  items: items ?? null,
});

export const listPriceCodes = (): PriceCode[] => db().priceCodes.map((c) => withCounts(c));

export function findPriceCode(id: string): PriceCode | undefined {
  const code = db().priceCodes.find((c) => c.id === id);
  return code ? withCounts(code, listPriceCodeItems(id)) : undefined;
}

/** Isi satu price code. Produk yang tidak punya baris di sini memakai `basePrice`. */
export const listPriceCodeItems = (priceCodeId: string): PriceCodeItem[] =>
  db().priceCodeItems.filter((i) => i.priceCodeId === priceCodeId);

/** Satu produk muncul di price code mana saja — sumber kartu harga di detail produk. */
export const listPriceCodeItemsByProduct = (productId: string): PriceCodeItem[] =>
  db().priceCodeItems.filter((i) => i.productId === productId);

/**
 * Kode unik antar baris AKTIF dan case-insensitive — meniru partial unique index
 * `uq_price_codes_code_active` di V001, yang memakai `lower(code)`.
 */
export const priceCodeTaken = (code: string, exceptId?: string): boolean =>
  db().priceCodes.some(
    (c) => c.id !== exceptId && c.code.toLowerCase() === code.trim().toLowerCase(),
  );

export function insertPriceCode(code: PriceCode): PriceCode {
  db().priceCodes.push(code);
  return withCounts(code);
}

export function updatePriceCodeRow(
  id: string,
  patch: Partial<PriceCode>,
): PriceCode | undefined {
  const idx = db().priceCodes.findIndex((c) => c.id === id);
  if (idx < 0) return undefined;
  const updated = { ...db().priceCodes[idx], ...patch, id };
  db().priceCodes[idx] = updated;

  /**
   * Backend menurunkan `priceCodeName`/`priceCodeCode` dari JOIN, jadi ia otomatis
   * ikut berubah. Mock menyimpannya sebagai salinan, maka salinannya disegarkan di
   * sini — tanpa ini, mengubah nama sebuah price code membuat daftar outlet dan kartu
   * harga produk menampilkan nama lama sampai proses dev di-restart.
   */
  db().priceCodeItems = db().priceCodeItems.map((item) =>
    item.priceCodeId === id
      ? { ...item, priceCodeCode: updated.code, priceCodeName: updated.name }
      : item,
  );
  db().outlets = db().outlets.map((outlet) =>
    outlet.priceCodeId === id ? { ...outlet, priceCodeName: updated.name } : outlet,
  );

  return withCounts(updated);
}

/** Guard backend: price code yang masih dipakai outlet tak boleh dihapus. */
export const priceCodeInUse = (id: string): boolean => priceCodeOutletCount(id) > 0;

export function deletePriceCode(id: string): boolean {
  const before = db().priceCodes.length;
  db().priceCodes = db().priceCodes.filter((c) => c.id !== id);
  // Induknya di-soft delete di backend, tapi isinya tetap dibuang eksplisit supaya
  // tidak tertinggal sebagai harga yatim yang tak terlihat dari mana pun.
  db().priceCodeItems = db().priceCodeItems.filter((i) => i.priceCodeId !== id);
  return db().priceCodes.length < before;
}

/**
 * GANTI SELURUH isi price code. Produk yang tidak ada di payload DIHAPUS itemnya —
 * artinya kembali memakai harga dasar. Itulah satu-satunya cara membatalkan harga
 * khusus, dan layar menyebutnya "kosongkan isian = pakai harga dasar".
 */
export function replacePriceCodeItems(
  priceCodeId: string,
  entries: { productId: string; price: number }[],
): PriceCodeItem[] | undefined {
  const code = db().priceCodes.find((c) => c.id === priceCodeId);
  if (!code) return undefined;

  const items: PriceCodeItem[] = [];
  for (const entry of entries) {
    const product = findProduct(entry.productId);
    if (!product) return undefined;
    items.push({
      priceCodeId: code.id,
      priceCodeCode: code.code,
      priceCodeName: code.name,
      productId: product.id,
      productSku: product.sku,
      productName: product.name,
      price: entry.price,
    });
  }

  db().priceCodeItems = [
    ...db().priceCodeItems.filter((i) => i.priceCodeId !== priceCodeId),
    ...items,
  ];
  return items;
}

// ── Stok & produksi ──────────────────────────────────────────────────────────
export const listStockBalances = (): StockBalance[] => db().stockBalances;
export const listStockMovements = (): StockMovement[] => db().stockMovements;
export const listProductionBatches = (): ProductionBatch[] => db().productionBatches;
/**
 * Forecast produk (§14.4) — DITURUNKAN dari state, bukan dibaca dari fixture.
 *
 * Rumusnya disalin dari `ForecastServiceImpl` (snack-reporting) supaya mode mock tidak
 * menjanjikan perilaku yang berbeda dari backend nyata. Pola yang sama dipakai
 * `withRouteCounts`: angka agregat dihitung dari sumber yang sama dengan penentunya,
 * sebab angka yang ditulis tangan baru ketahuan salah setelah pindah ke backend.
 *
 * Yang WAJIB tetap sama dengan backend:
 * - hanya produk AKTIF (`listActiveProducts`);
 * - layak jual = `GOOD` + `OBBF`, `SPOILED` TIDAK dihitung (PRD §206);
 * - rata-rata dibulatkan KE ATAS — 0,4/hari yang jatuh ke 0 akan membuat produk yang
 *   benar-benar bergerak terbaca "aman selamanya";
 * - `estimatedDaysCover` dibatasi 999 (`DAYS_COVER_CAP`) dan bernilai 999 pula saat
 *   rata-ratanya nol. Ini SENTINEL, bukan angka hari — layar yang menerjemahkannya;
 * - saran hanya muncul saat stok DI BAWAH ambang: peringatan yang selalu tampil
 *   berhenti dibaca.
 */
const DAYS_COVER_CAP = 999;

export function listProductForecasts(period: number): ProductForecast[] {
  const outflowByProduct = new Map<string, number>();
  for (const entry of mockProductOutflows) {
    if (entry.daysAgo > period) continue;
    outflowByProduct.set(entry.productId, (outflowByProduct.get(entry.productId) ?? 0) + entry.qty);
  }

  const sellableByProduct = new Map<string, number>();
  for (const balance of db().stockBalances) {
    if (balance.condition === "SPOILED") continue;
    sellableByProduct.set(
      balance.productId,
      (sellableByProduct.get(balance.productId) ?? 0) + balance.qty,
    );
  }

  return db()
    .products.filter((p) => p.isActive)
    .map((product) => {
      const sellableQty = sellableByProduct.get(product.id) ?? 0;
      const movingAverage = Math.ceil((outflowByProduct.get(product.id) ?? 0) / period);
      const estimatedDaysCover =
        movingAverage <= 0
          ? DAYS_COVER_CAP
          : Math.min(DAYS_COVER_CAP, Math.floor(sellableQty / movingAverage));

      return {
        productId: product.id,
        productName: product.name,
        movingAverage30: movingAverage,
        currentStock: sellableQty,
        estimatedDaysCover,
        reorderSuggestion: reorderSuggestion(product, sellableQty, movingAverage, period),
      } satisfies ProductForecast;
    })
    .sort((a, b) => a.estimatedDaysCover - b.estimatedDaysCover);
}

/** Cukupi kembali sampai ambang, DITAMBAH kebutuhan satu periode ke depan. */
function reorderSuggestion(
  product: Product,
  sellableQty: number,
  movingAverage: number,
  period: number,
): ProductForecast["reorderSuggestion"] {
  const threshold = product.lowStockThreshold;
  if (threshold <= 0 || sellableQty >= threshold) return null;

  const ratio = sellableQty / threshold;
  return {
    qty: threshold - sellableQty + movingAverage * period,
    urgency: ratio <= 0.25 ? "HIGH" : ratio <= 0.6 ? "MEDIUM" : "LOW",
  };
}

// ── Rute (§4.7) ──────────────────────────────────────────────────────────────
/**
 * Angka agregat DIHITUNG dari state, bukan dibaca dari fixture — meniru
 * `RouteServiceImpl.toResponse` + `TripClient.countActiveByRouteIds`. Kalau disimpan
 * sebagai angka, bug perhitungan baru akan terlihat setelah pindah ke backend nyata.
 *
 * `tripCount` menghitung trip BERJALAN saja, himpunan yang persis sama dengan yang
 * ditolak `routeInUse` — supaya baris bertulis "belum dipakai" tidak gagal dihapus.
 */
const withRouteCounts = (route: RouteSeed): Route => ({
  ...route,
  outletCount: route.outlets.length,
  tripCount: db().trips.filter(
    (t) => t.routeId === route.id && (t.status === "PLANNED" || t.status === "IN_PROGRESS"),
  ).length,
});

export const listRoutes = (): Route[] => db().routes.map(withRouteCounts);

export function findRoute(id: string): Route | undefined {
  const route = db().routes.find((r) => r.id === id);
  return route ? withRouteCounts(route) : undefined;
}

/** Rute yang MEMUAT sebuah outlet — disaring di sini, bukan di layar. */
export const listRoutesByOutlet = (outletId: string): Route[] =>
  db().routes.filter((r) => r.outlets.some((o) => o.outletId === outletId)).map(withRouteCounts);

/**
 * Nama unik antar baris AKTIF dan case-insensitive — meniru partial unique index
 * `uq_routes_name_active` di V005, yang memakai `lower(name)`.
 */
export const routeNameTaken = (name: string, exceptId?: string): boolean =>
  db().routes.some(
    (r) => r.id !== exceptId && r.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );

export function insertRoute(route: RouteSeed): Route {
  db().routes.push(route);
  return withRouteCounts(route);
}

/** Hanya identitas (nama/deskripsi) — susunan outlet punya endpointnya sendiri. */
export function updateRouteRow(
  id: string,
  patch: Partial<Pick<RouteSeed, "name" | "description">>,
): Route | undefined {
  const idx = db().routes.findIndex((r) => r.id === id);
  if (idx < 0) return undefined;
  const updated = { ...db().routes[idx], ...patch, id };
  db().routes[idx] = updated;
  return withRouteCounts(updated);
}

/**
 * Guard `RouteServiceImpl.delete`: rute yang sedang disusuri trip berjalan tak boleh
 * dihapus. Tidak ada FK yang menahannya (FK lintas modul sengaja dilepas, PDD §2.4.2),
 * jadi penolakannya memang harus datang dari sini — sama seperti di backend.
 */
export const routeInUse = (id: string): boolean => (findRoute(id)?.tripCount ?? 0) > 0;

export function deleteRoute(id: string): boolean {
  const before = db().routes.length;
  db().routes = db().routes.filter((r) => r.id !== id);
  return db().routes.length < before;
}

/**
 * GANTI SELURUH susunan outlet sebuah rute (replace penuh, idempotent).
 *
 * Daftar KOSONG sah — artinya "keluarkan seluruh outlet dari rute ini". `sequenceOrder`
 * dipakai apa adanya dari payload; layar yang bertanggung jawab mengirimnya 1..n tanpa
 * bolong, persis seperti backend yang juga menyimpan angka kiriman.
 *
 * Nama outlet di-JOIN ulang di sini (backend memakai `join fetch`), sehingga mengganti
 * nama sebuah outlet tidak meninggalkan nama lama di susunan rute.
 */
export function replaceRouteOutlets(
  routeId: string,
  entries: { outletId: string; sequenceOrder: number }[],
): Route | undefined {
  const idx = db().routes.findIndex((r) => r.id === routeId);
  if (idx < 0) return undefined;

  const outlets: RouteOutlet[] = [];
  for (const entry of entries) {
    const outlet = db().outlets.find((o) => o.id === entry.outletId);
    if (!outlet) return undefined;
    outlets.push({
      outletId: outlet.id,
      outletName: outlet.name,
      sequenceOrder: entry.sequenceOrder,
    });
  }

  const updated = { ...db().routes[idx], outlets };
  db().routes[idx] = updated;
  return withRouteCounts(updated);
}

// ── Penjualan, piutang & kunjungan (§7, §8, §13) ─────────────────────────────
/**
 * Terbaru dulu — urutannya ditetapkan di sini, sama seperti query backend.
 *
 * Kedua filter OPSIONAL, meniru `InvoiceRepository.search`. `outletId` tidak wajib
 * karena invoice WALK-IN ber-`outletId` null: mewajibkannya membuat penjualan
 * walk-in tercatat tapi tak pernah terbaca.
 */
export const listInvoices = (filter: { outletId?: string; tripId?: string }): Invoice[] =>
  db()
    .invoices.filter(
      (i) =>
        (!filter.outletId || i.outletId === filter.outletId) &&
        (!filter.tripId || i.tripId === filter.tripId),
    )
    .sort((a, b) => (b.issuedAt ?? "").localeCompare(a.issuedAt ?? ""));

/**
 * Kunjungan tersaring. Ketiga filter OPSIONAL — `undefined` berarti "jangan saring
 * menurut dimensi itu", meniru `ActivityRepository.search`.
 *
 * `outletId` sengaja tidak wajib: walk-in adalah activity TANPA outlet, jadi
 * mewajibkannya membuat seluruh penjualan walk-in mustahil terbaca. Perbandingan
 * `a.outletId === outletId` menyaring baris `null` dengan sendirinya, sama seperti
 * `NULL = ?` di SQL — jadi mode mock dan backend nyata sepakat tanpa perlakuan khusus.
 */
export const listActivities = (filter: {
  outletId?: string;
  tripId?: string;
  status?: string;
}): Activity[] =>
  db()
    .activities.filter(
      (a) =>
        (!filter.outletId || a.outletId === filter.outletId) &&
        (!filter.tripId || a.tripId === filter.tripId) &&
        (!filter.status || a.status === filter.status),
    )
    .sort((a, b) => b.checkInAt.localeCompare(a.checkInAt));

/**
 * Ringkasan penjualan N hari — DIHITUNG dari state, bukan dibaca dari fixture.
 * Meniru `InvoiceRepository.sumSince`: invoice VOID dikecualikan (invoice yang
 * dibatalkan bukan penjualan), dan batasnya benar-benar N hari ke belakang.
 */
export function salesSummaryOf(outletId: string, days: number): SalesSummary {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const rows = db().invoices.filter(
    (i) => i.outletId === outletId && i.status !== "VOID" && (i.issuedAt ?? "") >= since,
  );
  return {
    totalAmount: rows.reduce((sum, i) => sum + i.totalAmount, 0),
    invoiceCount: rows.length,
    days,
  };
}

/**
 * Piutang satu outlet — DIHITUNG, meniru `ReceivableRepository.summarize` baris demi
 * baris: hanya UNPAID/PARTIAL yang dihitung berjalan, dan status diturunkan dari umur
 * tagihan tertua (ambang 30 hari).
 *
 * Sengaja tidak membaca `mockReceivables`: angka tersimpan membuat pembayaran di mode
 * mock tidak mengubah apa pun, dan bug perhitungannya baru terlihat setelah pindah ke
 * backend — persis jebakan yang sudah kena sekali pada `itemCount` price code.
 */
export function receivableOf(outletId: string): Receivable {
  const berjalan = db().invoices.filter(
    (i) => i.outletId === outletId && (i.status === "UNPAID" || i.status === "PARTIAL"),
  );
  const outstandingAmount = berjalan.reduce(
    (sum, i) => sum + (i.totalAmount - (i.paidAmount ?? 0)),
    0,
  );
  const jatuhTempo = berjalan
    .map((i) => i.dueDate)
    .filter((d): d is string => Boolean(d))
    .sort();
  const oldestDueDate = jatuhTempo[0] ?? null;

  const ambangOverdue = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const status: Receivable["status"] =
    oldestDueDate !== null && oldestDueDate < ambangOverdue
      ? "OVERDUE"
      : outstandingAmount === 0
        ? "PAID"
        : berjalan.some((i) => i.status === "PARTIAL")
          ? "PARTIAL"
          : "PENDING";

  return {
    outletId,
    outletName: findOutlet(outletId)?.name,
    outstandingInvoiceCount: berjalan.length,
    outstandingAmount,
    oldestDueDate,
    status,
  };
}

// ── Lokasi stok (§5.5) ───────────────────────────────────────────────────────
/**
 * Kedua filter OPSIONAL, meniru `StockLocationController.list`. Diurutkan menurut
 * tipe lalu nama supaya dropdown "lokasi van" punya urutan yang stabil antar-permintaan.
 */
export const listStockLocations = (filter: {
  type?: StockLocationType;
  isActive?: boolean;
}): StockLocation[] =>
  db()
    .stockLocations.filter(
      (l) =>
        (!filter.type || l.type === filter.type) &&
        (filter.isActive === undefined || l.isActive === filter.isActive),
    )
    .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));

export const findStockLocation = (id: string): StockLocation | undefined =>
  db().stockLocations.find((l) => l.id === id);

// ── Nomor dokumen (padanan platform.document_sequences) ──────────────────────
/**
 * `PREFIX-MMyy-NNNNNN`, grain per (prefix, TAHUN) — bukan per bulan, persis
 * `DocumentNumberServiceImpl`. Bulan hanya bagian format string, jadi dokumen Januari
 * dan Februari berbagi urutan yang sama; menghitung per bulan akan membuat nomor
 * berulang setiap awal bulan di mode mock sementara backend tidak.
 */
function nextDocNo(prefix: string): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const key = `${prefix}:${year}`;
  const seq = (db().docSequences[key] ?? 0) + 1;
  db().docSequences[key] = seq;
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const yy = String(year % 100).padStart(2, "0");
  return `${prefix}-${mm}${yy}-${String(seq).padStart(6, "0")}`;
}

/** UUID v4 acak — `crypto.randomUUID` tersedia di runtime Node maupun Edge. */
const newId = (): string => crypto.randomUUID();

/** Waktu sekarang dalam bentuk `ISODateString` naif-UTC, sama seperti balasan backend. */
const nowIso = (): string => new Date().toISOString().slice(0, 19);

// ── Mutasi stok bersama (padanan StockClient) ────────────────────────────────
/**
 * Satu perintah pemindahan — padanan `MoveCommand` di `snack-stock-client`.
 *
 * `fromLocationId`/`toLocationId` boleh null (barang masuk / keluar sistem), tapi
 * tidak boleh keduanya — aturan yang sama dijaga `StockMovementServiceImpl.createManual`.
 */
interface MoveCommand {
  productId: string;
  fromLocationId: string | null;
  toLocationId: string | null;
  qty: number;
  condition: StockCondition;
  refType: StockMovement["refType"];
  refId: string | null;
  docNo: string | null;
  notes: string | null;
  createdTz: string;
}

/**
 * Pecah packing list menjadi movement AGREGAT per (produk, kondisi).
 *
 * Inti aturan §6: baris `items[]` adalah satu KEMASAN, dan dua kardus sanjai
 * (100 + 78) menghasilkan SATU movement 178 pcs — identitas kardus tidak dilacak di
 * stok. Ditaruh di sini, bukan disalin tiga kali di van-loading/cargo/titip, persis
 * seperti `PackingListAggregation` di `snack-stock-client`.
 */
function aggregatePackingList(items: PackingListItem[]): Map<string, number> {
  const agregat = new Map<string, number>();
  for (const item of items) {
    const key = `${item.productId}|${item.condition}`;
    agregat.set(key, (agregat.get(key) ?? 0) + item.qty);
  }
  return agregat;
}

const balanceOf = (productId: string, locationId: string, condition: StockCondition) =>
  db().stockBalances.find(
    (b) => b.productId === productId && b.locationId === locationId && b.condition === condition,
  );

/** Saldo LAYAK JUAL di sebuah lokasi — `GOOD` + `OBBF`, `SPOILED` tidak dihitung. */
export const sellableQtyAt = (locationId: string): number =>
  db()
    .stockBalances.filter((b) => b.locationId === locationId && b.condition !== "SPOILED")
    .reduce((sum, b) => sum + b.qty, 0);

/** Seluruh saldo di sebuah lokasi, apa pun kondisinya — dasar guard "van harus nol". */
export const totalQtyAt = (locationId: string): number =>
  db()
    .stockBalances.filter((b) => b.locationId === locationId)
    .reduce((sum, b) => sum + b.qty, 0);

/**
 * Jalankan sekumpulan perintah SEKALIGUS — atau tidak sama sekali.
 *
 * Stok diperiksa lebih dulu untuk SELURUH perintah sebelum satu pun saldo disentuh:
 * memindahkan sambil memvalidasi akan meninggalkan dokumen separuh jadi begitu baris
 * kelima kehabisan stok, dan mode mock kehilangan jaminan "satu transaksi" yang justru
 * dijanjikan backend.
 *
 * @returns pesan kegagalan bila stok kurang; `null` bila seluruhnya berhasil.
 */
function moveAll(commands: MoveCommand[]): string | null {
  for (const cmd of commands) {
    if (!cmd.fromLocationId) continue;
    const tersedia = balanceOf(cmd.productId, cmd.fromLocationId, cmd.condition)?.qty ?? 0;
    if (tersedia < cmd.qty) {
      const nama = findProduct(cmd.productId)?.name ?? cmd.productId;
      return `Stok ${cmd.condition} ${nama} di lokasi asal tidak cukup (${tersedia} < ${cmd.qty})`;
    }
  }

  const at = nowIso();
  for (const cmd of commands) {
    if (cmd.fromLocationId) {
      const asal = balanceOf(cmd.productId, cmd.fromLocationId, cmd.condition);
      if (asal) {
        asal.qty -= cmd.qty;
        asal.lastMovementAt = at;
      }
    }
    if (cmd.toLocationId) {
      const tujuan = balanceOf(cmd.productId, cmd.toLocationId, cmd.condition);
      if (tujuan) {
        tujuan.qty += cmd.qty;
        tujuan.lastMovementAt = at;
      } else {
        const lokasi = findStockLocation(cmd.toLocationId);
        db().stockBalances.push({
          productId: cmd.productId,
          productName: findProduct(cmd.productId)?.name,
          locationId: cmd.toLocationId,
          locationName: lokasi?.name,
          locationType: lokasi?.type,
          condition: cmd.condition,
          qty: cmd.qty,
          lastMovementAt: at,
        });
      }
    }

    db().stockMovements.unshift({
      id: newId(),
      docNo: cmd.docNo,
      productId: cmd.productId,
      fromLocationId: cmd.fromLocationId,
      toLocationId: cmd.toLocationId,
      qty: cmd.qty,
      condition: cmd.condition,
      // TRANSFER bila keduanya terisi; selain itu arah masuk/keluar sistem.
      movementType: cmd.fromLocationId && cmd.toLocationId ? "TRANSFER" : cmd.toLocationId ? "IN" : "OUT",
      refType: cmd.refType,
      refId: cmd.refId,
      notes: cmd.notes,
      createdAt: at,
      // Movement MEWARISI zona dokumen induknya — jangan membaca zona server.
      createdTz: cmd.createdTz,
    });
  }
  return null;
}

// ── Trip (§6.1) ──────────────────────────────────────────────────────────────
export const findTrip = (id: string): Trip | undefined => db().trips.find((t) => t.id === id);

/**
 * Terbaru dulu menurut rencana mulai. Kedua filter opsional, meniru
 * `TripRepository.search`.
 */
export const listTrips = (filter: { salesUserId?: string; status?: TripStatus }): Trip[] =>
  db()
    .trips.filter(
      (t) =>
        (!filter.salesUserId || t.salesUserId === filter.salesUserId) &&
        (!filter.status || t.status === filter.status),
    )
    .sort((a, b) => b.plannedStartDate.localeCompare(a.plannedStartDate));

/**
 * UC-O-16 E1 — yang ditahan hanya trip `IN_PROGRESS`, BUKAN `PLANNED`.
 *
 * Menjadwalkan trip berikutnya untuk sales yang sama tetap boleh; yang tidak boleh
 * adalah dua trip berjalan sekaligus, sebab van dimuat dari nol tiap trip dan isi van
 * jadi tak bisa ditelusuri.
 */
export const hasRunningTrip = (salesUserId: string): boolean =>
  db().trips.some((t) => t.salesUserId === salesUserId && t.status === "IN_PROGRESS");

/**
 * `GET /trips/current` — trip yang sedang dijalani SATU sales (§6.1).
 *
 * Aturannya harus SAMA PERSIS dengan `TripServiceImpl.findCurrentForSales`: yang
 * `IN_PROGRESS` menang, sebab hanya itu yang bisa dikerjakan hari ini (biaya, ambil
 * cargo, dan titip semuanya menuntutnya). Baru bila tak ada, `PLANNED` dengan tanggal
 * rencana TERDEKAT — supaya layar sales pagi hari menyebut "menunggu muat van" alih-alih
 * tampil kosong.
 *
 * Tie-break `id` bukan hiasan: sales boleh punya beberapa trip `PLANNED`, dan urutan
 * tanpa tie-break membuat jawabannya berganti-ganti sehingga layar seolah berpindah
 * trip sendiri.
 */
export function findCurrentTripForSales(salesUserId: string): Trip | undefined {
  const berjalan = db().trips.find(
    (t) => t.salesUserId === salesUserId && t.status === "IN_PROGRESS",
  );
  if (berjalan) return berjalan;
  return db()
    .trips.filter((t) => t.salesUserId === salesUserId && t.status === "PLANNED")
    .sort((a, b) => a.plannedStartDate.localeCompare(b.plannedStartDate) || a.id.localeCompare(b.id))
    .at(0);
}

export function insertTrip(input: {
  routeId: string;
  salesUserId: string;
  vanLocationId: string;
  plannedStartDate: string;
  plannedEndDate?: string | null;
  notes?: string | null;
  createdTz: string;
}): Trip {
  const trip: Trip = {
    id: newId(),
    routeId: input.routeId,
    routeName: db().routes.find((r) => r.id === input.routeId)?.name ?? null,
    salesUserId: input.salesUserId,
    salesUserName: findUserById(input.salesUserId)?.fullName ?? null,
    vanLocationId: input.vanLocationId,
    // Selalu PLANNED — status ditentukan server, bukan diminta klien.
    status: "PLANNED",
    plannedStartDate: input.plannedStartDate,
    plannedEndDate: input.plannedEndDate ?? null,
    actualStartAt: null,
    actualEndAt: null,
    notes: input.notes ?? null,
    createdTz: input.createdTz,
  };
  db().trips.push(trip);
  return trip;
}

/**
 * Ringkasan berjalan — DITURUNKAN dari state, bukan angka tertulis.
 *
 * Empat angka penjualan hardcode 0, dan itu BUKAN kemalasan: sisi tulis modul penjualan
 * memang belum ada (TECH_DEBT T-2), jadi backend nyata pun membalas nol. Mengarang angka
 * di sini akan membuat layar tampak benar di mode mock lalu berubah drastis begitu env
 * diisi — dan keterangan "pencatatan penjualan belum tersedia" yang wajib tampil di
 * kartu ringkasan jadi terbaca bohong.
 */
export function tripSummaryOf(tripId: string): TripSummary {
  const totalExpense = db()
    .expenses.filter((e) => e.tripId === tripId)
    .reduce((sum, e) => sum + e.amount, 0);
  const totalCashCollected = 0;
  return {
    totalSales: 0,
    totalCashCollected,
    totalTransferCollected: 0,
    totalOutstandingReceivable: 0,
    totalExpense,
    // Rumus yang sama dengan backend: Σ tunai − Σ expense. Refund dikeluarkan dari
    // cakupan MVP (retur diselesaikan lewat swap, yang tidak menyentuh uang).
    expectedDeposit: totalCashCollected - totalExpense,
  };
}

export function findTripDetail(id: string): TripDetail | undefined {
  const trip = findTrip(id);
  return trip ? { ...trip, summary: tripSummaryOf(id) } : undefined;
}

// ── Muat van (§6.1) ──────────────────────────────────────────────────────────
export const listVanLoadings = (tripId: string): VanLoading[] =>
  db()
    .vanLoadings.filter((v) => v.tripId === tripId)
    .sort((a, b) => b.loadedAt.localeCompare(a.loadedAt));

/**
 * Dua efek samping sekaligus, dan keduanya WAJIB ditiru mock agar perilakunya tidak
 * berbeda dari backend: stok berpindah gudang → van sebagai movement AGREGAT, dan
 * trip naik sendiri ke `IN_PROGRESS` (UC-O-16 Alt-A) — bukan lewat aksi terpisah.
 *
 * @returns dokumen muat van, atau pesan kegagalan stok (dipetakan 422 `STOCK_INSUFFICIENT`).
 */
export function insertVanLoading(
  tripId: string,
  input: {
    sourceLocationId: string;
    loadedAt?: string | null;
    items: PackingListItem[];
    notes?: string | null;
    createdTz: string;
  },
): { loading: VanLoading } | { error: string } {
  const trip = findTrip(tripId);
  if (!trip) return { error: "Trip tidak ditemukan" };
  const vanLocationId = trip.vanLocationId;
  if (!vanLocationId) return { error: "Trip belum punya lokasi van" };

  const id = newId();
  const commands: MoveCommand[] = [...aggregatePackingList(input.items)].map(([key, qty]) => {
    const [productId = "", condition = "GOOD"] = key.split("|");
    return {
      productId,
      fromLocationId: input.sourceLocationId,
      toLocationId: vanLocationId,
      qty,
      condition: condition as StockCondition,
      refType: "VAN_LOADING",
      refId: id,
      docNo: null,
      notes: "Muat van",
      createdTz: input.createdTz,
    };
  });

  const gagal = moveAll(commands);
  if (gagal) return { error: gagal };

  const loadedAt = input.loadedAt ?? nowIso();
  // Trip naik ke IN_PROGRESS SEBAGAI AKIBAT muat van; `actualStartAt` hanya diisi pada
  // muat van PERTAMA — muat susulan tidak boleh memundurkan tanggal mulai trip.
  trip.status = "IN_PROGRESS";
  trip.actualStartAt ??= loadedAt;

  const loading: VanLoading = {
    id,
    tripId,
    tripStatus: trip.status,
    sourceLocationId: input.sourceLocationId,
    vanLocationId,
    loadedAt,
    notes: input.notes ?? null,
    items: input.items.map((i) => ({ ...i, id: newId() })),
    createdTz: input.createdTz,
  };
  db().vanLoadings.push(loading);
  return { loading };
}

// ── Tutup trip (§6.1) ────────────────────────────────────────────────────────
/**
 * @returns dokumen penutupan, atau kode error yang SAMA dengan backend supaya layar
 *          memetakan pesannya lewat jalur yang sama di kedua mode.
 */
export function closeTrip(
  tripId: string,
  input: { cashDeposited: number; notes?: string | null; createdTz: string },
):
  | { closure: { docNo: string; closedAt: string; cashDeposited: number } & TripSummary }
  | { error: "TRIP_NOT_ACTIVE" | "VAN_NOT_EMPTY" | "NOT_FOUND"; message: string } {
  const trip = findTrip(tripId);
  if (!trip) return { error: "NOT_FOUND", message: "Trip tidak ditemukan" };
  if (trip.status !== "IN_PROGRESS") {
    return { error: "TRIP_NOT_ACTIVE", message: "Trip tidak sedang berjalan" };
  }

  // Guard van harus NOL menghitung SELURUH kondisi, bukan hanya yang layak jual:
  // barang rusak yang tertinggal di van juga tidak boleh lolos tanpa write-off.
  const sisaVan = trip.vanLocationId ? totalQtyAt(trip.vanLocationId) : 0;
  if (sisaVan > 0) {
    return {
      error: "VAN_NOT_EMPTY",
      message: `Van masih berisi ${sisaVan} pcs. Lakukan opname & kosongkan van sebelum menutup trip.`,
    };
  }

  const summary = tripSummaryOf(tripId);
  const closedAt = nowIso();
  trip.status = "CLOSED";
  trip.actualEndAt = closedAt;

  return {
    closure: {
      ...summary,
      docNo: nextDocNo("TR"),
      closedAt,
      cashDeposited: input.cashDeposited,
    },
  };
}

// ── Cargo (§6.2) ─────────────────────────────────────────────────────────────
export const listCargoShipments = (filter: {
  tripId?: string;
  status?: CargoShipment["status"];
}): CargoShipment[] =>
  db()
    .cargoShipments.filter(
      (c) =>
        (!filter.tripId || c.tripId === filter.tripId) &&
        (!filter.status || c.status === filter.status),
    )
    .sort((a, b) => (b.shippedAt ?? "").localeCompare(a.shippedAt ?? ""));

/**
 * Menerbitkan cargo memindahkan stok gudang → `CARGO_IN_TRANSIT`, dan — bila menyebut
 * `topupRequestId` — MENGGERAKKAN status permintaan itu sendiri ke
 * `FULFILLED`/`PARTIALLY_FULFILLED` (UC-W-13 Alt-A).
 *
 * Itulah sebabnya tidak ada aksi "Penuhi" tersendiri: tombol yang mengubah status tanpa
 * menerbitkan cargo hanya melaporkan barang terkirim yang sebenarnya masih di gudang.
 */
export function insertCargoShipment(input: {
  tripId: string;
  topupRequestId?: string | null;
  sourceLocationId: string;
  expedition: string;
  trackingNo?: string | null;
  destinationCity: string;
  destinationLoket?: string | null;
  shippedAt?: string | null;
  estimatedArrivalAt?: string | null;
  totalWeightKg?: number | null;
  notes?: string | null;
  items: PackingListItem[];
  createdTz: string;
}): { shipment: CargoShipment } | { error: string } {
  const transit = db().stockLocations.find((l) => l.type === "CARGO_IN_TRANSIT");
  if (!transit) return { error: "Lokasi transit cargo tidak ada" };

  const id = newId();
  const commands: MoveCommand[] = [...aggregatePackingList(input.items)].map(([key, qty]) => {
    const [productId = "", condition = "GOOD"] = key.split("|");
    return {
      productId,
      fromLocationId: input.sourceLocationId,
      toLocationId: transit.id,
      qty,
      condition: condition as StockCondition,
      refType: "CARGO_SHIPMENT",
      refId: id,
      docNo: null,
      notes: `Cargo ke ${input.destinationCity}`,
      createdTz: input.createdTz,
    };
  });

  const gagal = moveAll(commands);
  if (gagal) return { error: gagal };

  const shipment: CargoShipment = {
    id,
    docNo: nextDocNo("CG"),
    tripId: input.tripId,
    topupRequestId: input.topupRequestId ?? null,
    expedition: input.expedition,
    trackingNo: input.trackingNo ?? null,
    destinationCity: input.destinationCity,
    destinationLoket: input.destinationLoket ?? null,
    shippedAt: input.shippedAt ?? nowIso(),
    estimatedArrivalAt: input.estimatedArrivalAt ?? null,
    totalWeightKg: input.totalWeightKg ?? null,
    status: "IN_TRANSIT",
    notes: input.notes ?? null,
    items: input.items.map((i) => ({ ...i, id: newId() })),
    createdTz: input.createdTz,
  };
  db().cargoShipments.push(shipment);

  if (input.topupRequestId) fulfillTopupRequest(input.topupRequestId, shipment);
  return { shipment };
}

/**
 * Sales mengambil kiriman di loket — kebalikan `insertCargoShipment`: stok berpindah
 * `CARGO_IN_TRANSIT` → van, shipment naik ke `PICKED_UP`.
 *
 * Yang diterima dicatat per (produk, kondisi), BUKAN per kemasan: kardus yang sudah
 * dibuka di loket tak lagi punya identitas yang bisa dicocokkan dengan apa pun. Sisa
 * yang tak muat di van BUKAN urusan dokumen ini — ia dokumen titip tersendiri dengan
 * `sourceLocationId` = lokasi transit.
 *
 * Tidak ada status `ARRIVED` di jalur mana pun (dibuang 19 Jul 2026): `IN_TRANSIT`
 * langsung ke `PICKED_UP`.
 */
export function cargoPickup(
  shipmentId: string,
  input: {
    pickedAt?: string | null;
    notes?: string | null;
    receivedItems: { productId: string; qty: number; condition: StockCondition }[];
    createdTz: string;
  },
): { pickup: CargoPickup } | { error: "NOT_FOUND" | "NOT_IN_TRANSIT" | "STOCK"; message: string } {
  const shipment = db().cargoShipments.find((c) => c.id === shipmentId);
  if (!shipment) return { error: "NOT_FOUND", message: "Cargo tidak ditemukan" };
  if (shipment.status !== "IN_TRANSIT") {
    return {
      error: "NOT_IN_TRANSIT",
      message: `Cargo berstatus ${shipment.status}; hanya IN_TRANSIT yang bisa diambil`,
    };
  }
  const trip = findTrip(shipment.tripId);
  const vanLocationId = trip?.vanLocationId;
  if (!vanLocationId) return { error: "NOT_FOUND", message: "Trip belum punya lokasi van" };

  const transit = db().stockLocations.find((l) => l.type === "CARGO_IN_TRANSIT");
  if (!transit) return { error: "NOT_FOUND", message: "Lokasi transit cargo tidak ada" };

  const id = newId();
  const pickedAt = input.pickedAt ?? nowIso();
  // Diagregasi juga di sini: sales boleh menyebut dua baris untuk produk yang sama
  // (dua kardus dibongkar), dan stok tetap menerimanya sebagai satu movement.
  const agregat = new Map<string, number>();
  for (const item of input.receivedItems) {
    const key = `${item.productId}|${item.condition}`;
    agregat.set(key, (agregat.get(key) ?? 0) + item.qty);
  }
  const commands: MoveCommand[] = [...agregat].map(([key, qty]) => {
    const [productId = "", condition = "GOOD"] = key.split("|");
    return {
      productId,
      fromLocationId: transit.id,
      toLocationId: vanLocationId,
      qty,
      condition: condition as StockCondition,
      refType: "CARGO_PICKUP",
      refId: id,
      docNo: shipment.docNo,
      notes: `Ambil cargo ${shipment.docNo}`,
      createdTz: input.createdTz,
    };
  });

  const gagal = moveAll(commands);
  if (gagal) return { error: "STOCK", message: gagal };

  shipment.status = "PICKED_UP";

  return {
    pickup: {
      id,
      shipmentId,
      shipmentStatus: shipment.status,
      vanLocationId,
      pickedAt,
      notes: input.notes ?? null,
      receivedItems: input.receivedItems,
      // Dokumen turunan MEWARISI zona pengambilan, bukan zona pengiriman: yang
      // dicatat di sini kejadian di loket, dan loketnya bisa berada di zona lain.
      createdTz: input.createdTz,
    },
  };
}

// ── Top-up (§6.3) ────────────────────────────────────────────────────────────
export const listTopupRequests = (filter: {
  tripId?: string;
  status?: TopupRequest["status"];
}): TopupRequest[] =>
  db()
    .topupRequests.filter(
      (t) =>
        (!filter.tripId || t.tripId === filter.tripId) &&
        (!filter.status || t.status === filter.status),
    )
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));

export const findTopupRequest = (id: string): TopupRequest | undefined =>
  db().topupRequests.find((t) => t.id === id);

/**
 * Pengajuan top-up dari sales (§6.3) — **TIDAK menyentuh stok sama sekali**.
 *
 * Itu bukan kelalaian melainkan intinya: permintaan hanyalah permintaan, dan barangnya
 * baru bergerak ketika gudang menerbitkan cargo yang menyebut permintaan ini. Mengurangi
 * stok gudang di sini akan membuat barang "hilang" sejak diminta, sebelum siapa pun
 * memutuskan mengirimnya.
 */
export function insertTopupRequest(input: {
  tripId: string;
  requestedByUserId: string;
  destination?: string | null;
  notes?: string | null;
  items: { productId: string; qty: number }[];
  createdTz: string;
}): { request: TopupRequest } | { error: "NOT_FOUND"; message: string } {
  const trip = findTrip(input.tripId);
  if (!trip) return { error: "NOT_FOUND", message: "Trip tidak ditemukan" };

  const request: TopupRequest = {
    id: newId(),
    tripId: input.tripId,
    requestedByUserId: input.requestedByUserId,
    requestedByUserName: findUserById(input.requestedByUserId)?.fullName ?? null,
    destination: input.destination ?? null,
    notes: input.notes ?? null,
    // Selalu PENDING — statusnya ditentukan server dan hanya bergerak sebagai akibat
    // penerbitan cargo (atau penolakan gudang), tidak pernah diminta klien.
    status: "PENDING",
    rejectReason: null,
    cargoShipmentId: null,
    requestedAt: nowIso(),
    items: input.items.map((i) => ({
      id: newId(),
      productId: i.productId,
      productName: findProduct(i.productId)?.name ?? null,
      qty: i.qty,
      // WAJIB 0, bukan absen: layar gudang memajangnya berdampingan dengan `qty`
      // sebagai "0 dari 120", dan field yang hilang membuatnya terbaca "— dari 120".
      fulfilledQty: 0,
    })),
    createdTz: input.createdTz,
  };
  db().topupRequests.push(request);
  return { request };
}

/** Jumlah permintaan yang MENUNGGU — sumber angka banner antrean kotak masuk gudang. */
export const countPendingTopupRequests = (): number =>
  db().topupRequests.filter((t) => t.status === "PENDING").length;

/**
 * Dipanggil HANYA oleh `insertCargoShipment` — statusnya bergerak sebagai AKIBAT
 * penerbitan cargo, tidak pernah sebagai aksi tersendiri.
 *
 * Perbandingannya per PRODUK, bukan total: mengirim 120 sanjai untuk permintaan
 * 120 sanjai + 40 rendang bukan "terpenuhi" meski jumlah totalnya kebetulan cukup.
 */
function fulfillTopupRequest(requestId: string, shipment: CargoShipment): void {
  const request = findTopupRequest(requestId);
  if (!request || request.status !== "PENDING") return;

  const dikirim = new Map<string, number>();
  for (const item of shipment.items) {
    dikirim.set(item.productId, (dikirim.get(item.productId) ?? 0) + item.qty);
  }

  let semuaTerpenuhi = true;
  for (const item of request.items) {
    const qty = Math.min(item.qty, dikirim.get(item.productId) ?? 0);
    item.fulfilledQty = qty;
    if (qty < item.qty) semuaTerpenuhi = false;
  }

  request.status = semuaTerpenuhi ? "FULFILLED" : "PARTIALLY_FULFILLED";
  request.cargoShipmentId = shipment.id;
}

/**
 * Satu-satunya aksi MANUAL pada top-up. Alasan wajib — menolak tanpa alasan tidak
 * berguna bagi sales yang sedang berdiri di lapangan dengan van menipis: yang ia
 * butuhkan bukan kata "ditolak", melainkan apakah harus menunggu atau melanjutkan.
 */
export function rejectTopupRequest(
  id: string,
  reason: string,
): { request: TopupRequest } | { error: "NOT_FOUND" | "ALREADY_PROCESSED" } {
  const request = findTopupRequest(id);
  if (!request) return { error: "NOT_FOUND" };
  if (request.status !== "PENDING") return { error: "ALREADY_PROCESSED" };
  request.status = "REJECTED";
  request.rejectReason = reason;
  return { request };
}

// ── Titip (§6.4) ─────────────────────────────────────────────────────────────
/**
 * `tripId` OPSIONAL dan itu inti aturannya: titip yang belum diambil bertahan MELEWATI
 * penutupan trip (UC-O-17 Alt-A), jadi `?status=OPEN` tanpa `tripId` wajib tetap
 * memuat titipan milik trip yang sudah `CLOSED`.
 */
export const listStockTitips = (filter: {
  tripId?: string;
  status?: StockTitip["status"];
}): StockTitip[] =>
  db()
    .stockTitips.filter(
      (t) =>
        (!filter.tripId || t.tripId === filter.tripId) &&
        (!filter.status || t.status === filter.status),
    )
    .sort((a, b) => b.titipedAt.localeCompare(a.titipedAt));

/**
 * Cari-atau-BUAT lokasi `CARGO_TITIP` dari nama tempat — padanan
 * `StockClient.findOrCreateTitipLocation`.
 *
 * Ini sebab `stockLocations` di mock ini WAJIB bisa bertambah saat runtime: tempat
 * penitipan tak pernah didaftarkan lebih dulu (sales menitip di warung yang kebetulan
 * bersedia), jadi mock berdaftar-tetap akan menolak penitipan PERTAMA di setiap tempat
 * baru — yaitu hampir semuanya.
 *
 * Pencocokan nama tanpa peduli besar-kecil huruf: "Loket Sentral" dan "loket sentral"
 * adalah tempat yang sama, dan memperlakukannya sebagai dua lokasi memecah saldo
 * titipan menjadi dua tumpukan yang tak pernah bertemu.
 *
 * `titipPlace.type` sendiri tidak disimpan di sini: backend menaruhnya di
 * `stock_locations.metadata` sebagai `{"kind":"…"}` dan tak satu pun respons
 * membawanya keluar, jadi `StockLocation` di `@anekasnack/types` memang tidak punya
 * medannya.
 */
function findOrCreateTitipLocation(name: string): StockLocation {
  const ada = db().stockLocations.find(
    (l) => l.type === "CARGO_TITIP" && l.name.toLowerCase() === name.toLowerCase(),
  );
  if (ada) return ada;
  const lokasi: StockLocation = {
    id: newId(),
    name,
    type: "CARGO_TITIP",
    ownerUserId: null,
    isActive: true,
  };
  db().stockLocations.push(lokasi);
  return lokasi;
}

/**
 * Menitipkan barang (§6.4) — stok berpindah dari van (atau transit cargo) ke lokasi
 * titip. **Titip = parkir stok, BUKAN konsinyasi**: barangnya tidak dijual.
 *
 * `titipPlace` datang sebagai NAMA, bukan id lokasi — lihat `findOrCreateTitipLocation`.
 */
export function insertStockTitip(input: {
  tripId: string;
  sourceLocationId: string;
  titipPlace: { name: string; type: TitipPlaceType };
  titipedAt?: string | null;
  notes?: string | null;
  items: StockTitipItem[];
  createdTz: string;
}): { titip: StockTitip } | { error: "NOT_FOUND" | "STOCK"; message: string } {
  if (!findTrip(input.tripId)) return { error: "NOT_FOUND", message: "Trip tidak ditemukan" };

  const lokasi = findOrCreateTitipLocation(input.titipPlace.name);
  const id = newId();
  const agregat = new Map<string, number>();
  for (const item of input.items) {
    const key = `${item.productId}|${item.condition}`;
    agregat.set(key, (agregat.get(key) ?? 0) + item.qty);
  }
  const commands: MoveCommand[] = [...agregat].map(([key, qty]) => {
    const [productId = "", condition = "GOOD"] = key.split("|");
    return {
      productId,
      fromLocationId: input.sourceLocationId,
      toLocationId: lokasi.id,
      qty,
      condition: condition as StockCondition,
      refType: "CARGO_TITIP",
      refId: id,
      docNo: null,
      notes: `Titip di ${lokasi.name}`,
      createdTz: input.createdTz,
    };
  });

  const gagal = moveAll(commands);
  if (gagal) return { error: "STOCK", message: gagal };

  const titip: StockTitip = {
    id,
    tripId: input.tripId,
    sourceLocationId: input.sourceLocationId,
    titipLocationId: lokasi.id,
    titipPlaceName: lokasi.name,
    titipedAt: input.titipedAt ?? nowIso(),
    notes: input.notes ?? null,
    status: "OPEN",
    // Baris disimpan APA ADANYA — beberapa baris untuk produk yang sama adalah bentuk
    // yang benar (dua kardus). Penggabungannya hanya terjadi di sisi movement.
    items: input.items.map((i) => ({
      ...i,
      id: newId(),
      productName: findProduct(i.productId)?.name ?? null,
      pickedQty: 0,
    })),
    createdTz: input.createdTz,
  };
  db().stockTitips.push(titip);
  return { titip };
}

/**
 * Mengambil kembali titipan (§6.4) — boleh SEBAGIAN, dan boleh setelah tripnya ditutup.
 *
 * Menunjuk `titipItemId`, bukan `productId`: satu produk boleh punya beberapa baris
 * titip, sehingga produk saja tidak cukup untuk tahu baris mana yang berkurang.
 *
 * `status` menjadi `PICKED_UP` HANYA saat seluruh baris habis — sisa sebanyak apa pun
 * membuat dokumennya tetap `OPEN`, sebab barang perusahaan yang masih di tempat orang
 * lain tidak boleh hilang dari daftar.
 */
export function titipPickup(input: {
  titipId: string;
  pickedAt?: string | null;
  notes?: string | null;
  items: { titipItemId: string; qty: number }[];
  createdTz: string;
}): { pickup: TitipPickup } | { error: "NOT_FOUND" | "ALREADY_PICKED" | "STOCK"; message: string } {
  const titip = db().stockTitips.find((t) => t.id === input.titipId);
  if (!titip) return { error: "NOT_FOUND", message: "Titipan tidak ditemukan" };
  if (titip.status === "PICKED_UP") {
    return { error: "ALREADY_PICKED", message: "Titipan sudah diambil seluruhnya" };
  }
  const vanLocationId = findTrip(titip.tripId)?.vanLocationId;
  if (!vanLocationId) return { error: "NOT_FOUND", message: "Trip belum punya lokasi van" };

  // Validasi SELURUH baris sebelum satu pun saldo bergerak — pengambilan separuh jadi
  // meninggalkan `pickedQty` yang tak cocok dengan stok mana pun.
  const commands: MoveCommand[] = [];
  for (const minta of input.items) {
    const baris = titip.items.find((i) => i.id === minta.titipItemId);
    if (!baris) {
      return { error: "NOT_FOUND", message: "Baris titip tidak ada di dokumen ini" };
    }
    const sisa = baris.qty - (baris.pickedQty ?? 0);
    if (minta.qty > sisa) {
      return {
        error: "STOCK",
        message: `Sisa titipan hanya ${sisa} pcs, diminta ${minta.qty}`,
      };
    }
    commands.push({
      productId: baris.productId,
      fromLocationId: titip.titipLocationId,
      toLocationId: vanLocationId,
      qty: minta.qty,
      condition: baris.condition,
      refType: "CARGO_TITIP",
      refId: titip.id,
      docNo: null,
      notes: `Ambil titipan di ${titip.titipPlaceName ?? "lokasi titip"}`,
      createdTz: input.createdTz,
    });
  }

  const gagal = moveAll(commands);
  if (gagal) return { error: "STOCK", message: gagal };

  for (const minta of input.items) {
    const baris = titip.items.find((i) => i.id === minta.titipItemId);
    if (baris) baris.pickedQty = (baris.pickedQty ?? 0) + minta.qty;
  }
  if (titip.items.every((i) => (i.pickedQty ?? 0) >= i.qty)) titip.status = "PICKED_UP";

  return {
    pickup: {
      titipId: titip.id,
      titipStatus: titip.status,
      vanLocationId,
      pickedAt: input.pickedAt ?? nowIso(),
      notes: input.notes ?? null,
      items: titip.items.map((i) => ({
        titipItemId: i.id ?? "",
        productId: i.productId,
        qty: i.qty,
        pickedQty: i.pickedQty ?? 0,
        remainingQty: i.qty - (i.pickedQty ?? 0),
      })),
      createdTz: input.createdTz,
    },
  };
}

// ── Biaya trip (§12) ─────────────────────────────────────────────────────────
export const listExpenses = (filter: {
  tripId?: string;
  category?: ExpenseCategory;
  dateFrom?: string;
  dateTo?: string;
}): Expense[] =>
  db()
    .expenses.filter(
      (e) =>
        (!filter.tripId || e.tripId === filter.tripId) &&
        (!filter.category || e.category === filter.category) &&
        (!filter.dateFrom || e.spentAt.slice(0, 10) >= filter.dateFrom) &&
        (!filter.dateTo || e.spentAt.slice(0, 10) <= filter.dateTo),
    )
    .sort((a, b) => b.spentAt.localeCompare(a.spentAt));

/**
 * Rekap dihitung atas SELURUH hasil filter, bukan atas halaman yang sedang tampil —
 * padanan `group by` di backend. Kategori tanpa pengeluaran TIDAK muncul sebagai kunci
 * bernilai nol; itu yang membedakan "belum ada" dari "ada tapi nol".
 */
/**
 * Mencatat biaya trip (§12.1) — lahir dari mobile lewat outbox.
 *
 * Hanya saat trip `IN_PROGRESS`, sama seperti `TripExpenseServiceImpl`: biaya adalah
 * pengeluaran DI PERJALANAN, dan trip yang belum berangkat atau sudah ditutup tidak
 * punya perjalanan untuk dibebani.
 *
 * `photoUrl` selalu null. Backend JSON-only — infrastruktur penyimpanan berkas belum
 * ada sama sekali (utang bersama foto activity/FOC/swap), jadi mock yang mengarang URL
 * di sini akan membuat layar menampilkan struk yang tak pernah bisa dibuka.
 *
 * `totalExpense` di `tripSummaryOf` sudah membaca `db().expenses`, jadi angkanya hidup
 * sendiri begitu baris ini masuk — tidak ada yang perlu disinkronkan.
 */
export function insertExpense(input: {
  tripId: string;
  category: ExpenseCategory;
  amount: number;
  spentAt?: string | null;
  notes?: string | null;
  createdTz: string;
}): { expense: Expense } | { error: "NOT_FOUND" | "TRIP_NOT_ACTIVE"; message: string } {
  const trip = findTrip(input.tripId);
  if (!trip) return { error: "NOT_FOUND", message: "Trip tidak ditemukan" };
  if (trip.status !== "IN_PROGRESS") {
    return {
      error: "TRIP_NOT_ACTIVE",
      message: "Biaya hanya bisa dicatat pada trip yang sedang berjalan",
    };
  }

  const expense: Expense = {
    id: newId(),
    docNo: nextDocNo("EX"),
    tripId: input.tripId,
    category: input.category,
    amount: input.amount,
    photoUrl: null,
    spentAt: input.spentAt ?? nowIso(),
    notes: input.notes ?? null,
    createdTz: input.createdTz,
  };
  db().expenses.push(expense);
  return { expense };
}

export function expenseSummaryOf(rows: Expense[]): ExpenseListSummary {
  const byCategory: ExpenseListSummary["byCategory"] = {};
  for (const row of rows) {
    byCategory[row.category] = (byCategory[row.category] ?? 0) + row.amount;
  }
  return { totalAmount: rows.reduce((sum, e) => sum + e.amount, 0), byCategory };
}
