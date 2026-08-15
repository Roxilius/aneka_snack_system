import type { SyncPullData } from "@anekasnack/contracts";
import type {
  CargoShipment,
  Expense,
  LoginResult,
  StockTitip,
  TopupRequest,
  TripStatus,
  User,
} from "@anekasnack/types";
import type { LoginCredentials, OutboxEntry, SessionStatus } from "./types";

/**
 * Kontrak yang DIMILIKI lapisan usecase dan DIIMPLEMENTASI adapter
 * (`db/dao/outbox.dao.ts`, `adapters/*`). Arahnya sengaja terbalik:
 * `core/` tak pernah mengimpor adapter — perakitannya di `core/container.ts`.
 * Itu yang membuat usecase bisa diuji tanpa SQLite, HTTP, maupun RN.
 */

export interface OutboxPort {
  listAll(): OutboxEntry[];
  enqueue(entry: OutboxEntry): void;
  update(entry: OutboxEntry): void;
}

/**
 * Pengirim satu mutasi ke server. Implementasi nyata memanggil `apiFetch`
 * dengan `X-Idempotency-Key`; implementasi mock menyelesaikan tanpa jaringan.
 * Melempar bila gagal — usecase yang memutuskan retry vs `needs_review`.
 */
export interface SyncTransportPort {
  dispatch(entry: OutboxEntry): Promise<void>;
}

/**
 * Port non-deterministik. Tanpa ini `new Date()` dan `uuid()` terkubur di dalam
 * usecase dan hasilnya tidak bisa diuji.
 */
export interface ClockPort {
  now(): Date;
  /**
   * Zona waktu PERANGKAT (id IANA), mis. `"Asia/Makassar"`.
   *
   * Ada di sini karena setiap dokumen membawa `createdTz` yang dikirim KLIEN di body
   * (keputusan terkunci #8). Membacanya di server salah dua kali: server berjalan di UTC
   * (`UtcTimeZoneVerifier`), dan outbox mobile di-push BELAKANGAN — jadi header pun akan
   * merekam zona saat sinkron, bukan zona saat sales benar-benar mencatatnya di lapangan.
   */
  timeZone(): string;
}

export interface IdPort {
  uuid(): string;
}

/**
 * Pemulihan sesi saat server menolak dengan 401. Diimplementasi lapisan auth dan
 * didaftarkan ke HTTP client lewat `setAuthCallbacks()` — supaya `services/http`
 * tidak perlu mengimpor `features` (arah dependensi tetap satu arah).
 */
export interface AuthRefreshPort {
  /** Tukar refresh token. `true` = akses token baru sudah tersimpan. */
  tryRefresh(): Promise<boolean>;
  /** Sesi tidak bisa dipulihkan — paksa logout. */
  onUnauthorized(): void;
}

/* ── Sync pull ─────────────────────────────────────────────────────────── */

export interface SyncPullTransportPort {
  /** Ambil delta sejak `since`; `null` = pull penuh pertama. Melempar bila gagal. */
  fetchDelta(since: string | null): Promise<SyncPullData>;
}

/**
 * Cache lokal sisi tulis untuk hasil pull. Dipetakan ke `db/dao/*` oleh adapter;
 * usecase tidak tahu ada SQLite di baliknya.
 */
export interface SyncCachePort {
  getSyncedAt(): string | null;
  upsertProducts(items: SyncPullData["products"]): void;
  upsertOutlets(items: SyncPullData["outletsAssigned"]): void;
  upsertPrices(items: SyncPullData["outletProductPrices"]): void;
  setActiveTrip(trip: SyncPullData["activeTrip"]): void;
  upsertInvoices(items: SyncPullData["outstandingInvoices"]): void;
  upsertReceivables(items: SyncPullData["receivables"]): void;
  setSyncedAt(value: string): void;
}

/* ── Mutasi lapangan sales (§6.2–6.4, §12) ─────────────────────────────── */

/**
 * Trip yang sedang dijalani — konteks WAJIB setiap mutasi lapangan.
 *
 * Sengaja mengembalikan bentuk sempit, bukan `Trip` utuh: usecase hanya perlu tahu trip
 * mana, van-nya di mana, dan apakah statusnya mengizinkan. Membawa seluruh entity ke sini
 * membuat perubahan kolom trip merembet ke test usecase yang tak ada urusannya.
 */
export interface TripContextPort {
  current(): { id: string; vanLocationId: string; status: TripStatus } | null;
}

/**
 * Penulisan OPTIMISTIC dokumen lapangan ke cache lokal.
 *
 * Terpisah dari `SyncCachePort` karena perannya berbeda: yang itu menulis apa yang
 * DIKATAKAN server, yang ini menulis apa yang BELUM diketahui server. Menyatukannya akan
 * mengaburkan satu-satunya hal yang membedakan keduanya di layar — penanda "menunggu
 * terkirim".
 */
export interface FieldDocsCachePort {
  insertPendingExpense(expense: Expense): void;
  insertPendingTopup(request: TopupRequest): void;
  insertPendingTitip(titip: StockTitip): void;
  /** Terapkan pengambilan sebagian: `pickedQty` naik, status ikut bila seluruh baris habis. */
  applyPendingTitipPickup(titip: StockTitip): void;
  findTitip(id: string): StockTitip | null;
  /** Tandai kiriman sudah diambil sebelum servernya tahu. */
  markCargoPickedUp(shipmentId: string): void;
  findCargo(id: string): CargoShipment | null;
}

/* ── Sesi ──────────────────────────────────────────────────────────────── */

/** Impl auth (mock/http) — di-switch di `features/auth/api/index.ts`. */
export interface AuthApiPort {
  login(creds: LoginCredentials): Promise<LoginResult>;
  refresh(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }>;
  me(): Promise<User>;
  logout(): Promise<void>;
}

/** Penyimpanan token aman. `clearAll` sengaja MEMPERTAHANKAN email login terakhir. */
export interface TokenStoragePort {
  getAccessToken(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  saveTokens(accessToken?: string, refreshToken?: string): Promise<void>;
  saveUserId(userId: string): Promise<void>;
  clearAll(): Promise<void>;
}

/** State sesi yang dilihat UI + reset store efemeral saat logout. */
export interface SessionStatePort {
  setUser(user: User | null): void;
  setStatus(status: SessionStatus): void;
  resetAll(): void;
}
