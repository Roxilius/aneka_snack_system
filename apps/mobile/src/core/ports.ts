import type { SyncPullData } from "@anekasnack/contracts";
import type {
  CargoReceivedItem,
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
  /** Satu entri menurut `clientId`; `null` bila sudah tidak ada di antrean. */
  find(clientId: string): OutboxEntry | null;
  /**
   * Buang satu entri dari antrean — PERMANEN, dan satu-satunya penghapusan baris outbox
   * di seluruh aplikasi.
   *
   * Ada karena entri yang salah tak punya jalan keluar sebelumnya: satu-satunya saran di
   * tab Sinkron adalah mencatat ulang lewat layar asalnya, dan itu justru melahirkan
   * DUPLIKAT sebab entri lamanya tetap mengantre. Bentuk yang dipilih adalah
   * batal-lalu-catat-ulang, bukan pengeditan payload — mengubah isi entri yang sudah
   * membawa `idempotencyKey` berarti kunci yang sama menjanjikan dua badan berbeda, dan
   * yang menyimpan janji itu adalah cache idempotency server.
   */
  remove(clientId: string): void;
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
  /*
   * Namanya `replace…`, bukan `upsert…`, dan itu KONTRAK — bukan selera penamaan.
   * Potret `/sync/pull` selalu penuh (§15.1), dan hanya memuat yang masih berlaku:
   * invoice yang lunas, outlet yang sudah melunasi, dan harga yang dicabut owner
   * MENGHILANG dari payload alih-alih dikirim bernilai nol. Implementasi yang sekadar
   * menimpa akan membiarkan ketiganya hidup selamanya di perangkat — dan ketiganya
   * kesalahan uang yang tidak terlihat sebagai kerusakan di layar.
   */
  replaceProducts(items: SyncPullData["products"]): void;
  replaceOutlets(items: SyncPullData["outletsAssigned"]): void;
  /**
   * Isi price code (§4.6). Yang disimpan adalah BAHAN harga, bukan hasilnya: outlet
   * membawa `priceCodeId`-nya sendiri di `replaceOutlets`, dan yang mempertemukan
   * keduanya adalah resolver di `@anekasnack/calc`.
   */
  replacePriceCodeItems(items: SyncPullData["priceCodeItems"]): void;
  setActiveTrip(trip: SyncPullData["activeTrip"]): void;
  replaceInvoices(items: SyncPullData["outstandingInvoices"]): void;
  replaceReceivables(items: SyncPullData["receivables"]): void;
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
 * Potret saldo stok yang SUDAH ADA di perangkat — dasar penolakan dini mutasi yang pasti
 * ditolak server karena barangnya tidak cukup.
 *
 * Ada terpisah dari {@link FieldDocsCachePort} karena perannya berlawanan: yang itu MENULIS
 * apa yang belum diketahui server, yang ini MEMBACA apa yang terakhir dikatakan server.
 *
 * **Per (produk, KONDISI), bukan hanya `GOOD`.** Penitipan boleh membawa OBBF maupun barang
 * rusak — justru itu gunanya: van yang penuh barang tak terjual tidak menyisakan tempat
 * untuk barang jualan. Yang harus dijaga adalah saldo per kondisi, sebab menitipkan 10 pcs
 * rusak dari van yang hanya berisi 10 pcs bagus tetap dokumen yang pasti ditolak server.
 *
 * **Angkanya bisa BASI**, dan itu diterima sadar: ia potret sinkron terakhir. Konsekuensinya
 * pagar ini menolak yang JELAS salah, bukan menjamin yang lolos pasti diterima — otoritas
 * tetap milik server (`STOCK_INSUFFICIENT`). Menolak lebih awal tetap jauh lebih murah:
 * begitu entri masuk antrean, satu-satunya yang menemukan cacatnya adalah server, lima kali
 * percobaan kemudian, jauh dari layar yang bisa memperbaikinya.
 */
export interface StockSnapshotPort {
  /**
   * `"<productId>:<condition>"` → qty di lokasi itu. Pasangan tanpa saldo cukup ABSEN dari
   * peta — pemanggil yang menerjemahkan absen menjadi nol (pola `TripClient`).
   *
   * Kuncinya digabung, bukan peta bersarang: pemanggilnya selalu bertanya tentang PASANGAN
   * (produk ini, kondisi ini), dan peta bersarang memaksa setiap pemanggil menulis dua
   * pemeriksaan `undefined` yang salah satunya pasti terlewat.
   */
  qtyByProductCondition(locationId: string): Record<string, number>;
}

/** Kunci peta {@link StockSnapshotPort.qtyByProductCondition} — satu tempat, dua pemakai. */
export function kunciStok(productId: string, condition: string): string {
  return `${productId}:${condition}`;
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
  /**
   * Tandai kiriman sudah diambil sebelum servernya tahu — **berikut jumlah yang benar-benar
   * diterima**.
   *
   * Angka itu dulu dibuang di sini: usecase sudah memegangnya (ia baru saja mengantre
   * payload-nya) tetapi hanya `status` yang tersimpan, sehingga riwayat di perangkat cuma
   * bisa memajang isi surat jalan sampai ada jaringan — dan justru saat tak ada jaringan
   * pertanyaan "berapa yang tadi saya terima" paling sering ditanyakan.
   *
   * `shippedQty`/`variance` sengaja TIDAK ikut: keduanya milik server (`variance` kolom
   * GENERATED di database), dan sisi klien menghitungnya lewat `@anekasnack/calc` dari
   * packing list yang sudah ada di baris yang sama.
   */
  markCargoPickedUp(
    shipmentId: string,
    pickup: {
      pickedAt?: string | null;
      /** Catatan SALES — disimpan sebagai `pickupNotes`, terpisah dari catatan gudang. */
      notes?: string | null;
      receivedItems: CargoReceivedItem[];
    },
  ): void;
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
