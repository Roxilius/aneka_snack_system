import "server-only";
import {
  mockActivities,
  mockCategories,
  mockCreditBalances,
  mockOutlets,
  mockOutstandingInvoices,
  mockPermissions,
  mockPriceCodeItems,
  mockPriceCodes,
  mockProductForecasts,
  mockProducts,
  mockProductionBatches,
  mockProvinces,
  mockRoles,
  mockRoutes,
  mockStockBalances,
  mockStockMovements,
  mockTrips,
  mockUsers,
  type RouteSeed,
} from "@anekasnack/mock";
import type {
  Activity,
  CustomerCreditBalance,
  Invoice,
  Permission,
  Receivable,
  Role,
  Route,
  RouteOutlet,
  Trip,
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
   * Baca-saja untuk sekarang — belum ada endpoint tulis trip (TECH_DEBT T-2). Tetap
   * disalin ke state supaya "Dipakai trip" dihitung dari sumber yang sama dengan guard
   * hapus, bukan dari angka yang ditulis tangan di dua tempat.
   */
  trips: Trip[];
  invoices: Invoice[];
  activities: Activity[];
  creditBalances: CustomerCreditBalance[];
  stockBalances: StockBalance[];
  stockMovements: StockMovement[];
  productionBatches: ProductionBatch[];
  productForecasts: ProductForecast[];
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
      invoices: mockOutstandingInvoices.map((i) => ({ ...i })),
      activities: mockActivities.map((a) => ({ ...a })),
      creditBalances: mockCreditBalances.map((c) => ({ ...c })),
      stockBalances: mockStockBalances.map((b) => ({ ...b })),
      stockMovements: mockStockMovements.map((m) => ({ ...m })),
      productionBatches: mockProductionBatches.map((b) => ({ ...b })),
      productForecasts: mockProductForecasts.map((f) => ({ ...f })),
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
 * Tidak disalin ke `db()`: `PUT /roles/{id}/permissions` sengaja DI LUAR cakupan layar
 * Pengguna (matriks izin per peran adalah layar tersendiri), jadi tak ada yang bisa
 * mengubahnya — persis seperti provinsi di atas.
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
export const listProductForecasts = (): ProductForecast[] => db().productForecasts;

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
 * baris: hanya UNPAID/PARTIAL yang dihitung berjalan, net tak pernah negatif, dan
 * status diturunkan dari umur tagihan tertua (ambang 30 hari).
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
  const creditBalance =
    db().creditBalances.find((c) => c.outletId === outletId)?.balance ?? 0;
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
    creditBalance,
    // GREATEST di SQL — net tidak pernah negatif meski kredit melebihi tagihan.
    netReceivable: Math.max(outstandingAmount - creditBalance, 0),
    oldestDueDate,
    status,
  };
}
