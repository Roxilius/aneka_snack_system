import type { OutboxEntity } from "@anekasnack/contracts";

/**
 * Tipe domain milik lapisan `core/` — bebas framework (tanpa Drizzle, RN, HTTP).
 * Sengaja dipisah dari `db/schema` supaya usecase tidak terikat bentuk tabel.
 */

export type OutboxStatus = "pending" | "synced" | "needs_review";

export type MutationMethod = "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * Satu mutasi offline yang menunggu dikirim.
 *
 * `idempotencyKey` dibuat SEKALI saat di-antrikan dan tidak pernah diganti —
 * itulah yang membuat retry aman (server mengenali kunci yang sama dan
 * mengembalikan respons tersimpan, API_CONTRACT §3).
 */
export interface OutboxEntry {
  clientId: string;
  entity: string;
  endpoint: string;
  method: string;
  idempotencyKey: string;
  /** Body request, sudah di-`JSON.stringify`. */
  payload: string;
  status: OutboxStatus;
  attempts: number;
  lastError: string | null;
  /**
   * Trip tempat FOTO entri ini disimpan (§17.3). `null` untuk entri tanpa foto.
   *
   * Ada di BARIS ANTREAN, bukan di payload, dan itu keputusan sadar (21 Agu 2026): ia
   * keterangan tentang di mana berkasnya tersimpan — bukan bagian dokumennya. Sifatnya
   * sama dengan `idempotencyKey` di atas. Menaruhnya di body akan membuat satu fakta punya
   * dua sumber: server sudah bisa menurunkan trip dari dokumennya sendiri (checkout dari
   * `activityId`, foto dari activity-nya), jadi klaim klien di sana hanya bisa
   * BERSELISIH dengan kebenaran, tidak pernah menambahinya.
   *
   * Diisi saat MENGANTRE, bukan dibaca saat push — antrean dikirim belakangan, dan sales
   * yang menutup trip malam lalu sinkron besok pagi akan mendapati seluruh fotonya
   * menunjuk trip yang salah lalu ditolak `FILE_URL_INVALID`.
   */
  photoTripId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Ringkasan hasil satu siklus push — dipakai UI dan diasersi oleh test. */
export interface PushOutboxResult {
  synced: number;
  retrying: number;
  needsReview: number;
  /**
   * Entri yang DITAHAN karena dokumen yang ditunjuknya gagal terkirim di siklus ini.
   *
   * Dipisah dari `retrying` sebab artinya berbeda: yang `retrying` sudah dicoba dan gagal,
   * sedangkan yang ini belum dicoba sama sekali — dan memang tidak boleh dicoba, sebab
   * penolakannya sudah pasti. Menyatukan keduanya membuat jatah percobaan terlihat terpakai
   * padahal tidak.
   */
  ditahan: number;
}

/** Status sesi yang dilihat UI. */
export type SessionStatus = "idle" | "authenticated" | "unauthenticated";

export interface LoginCredentials {
  email: string;
  password: string;
}

/** Ringkasan satu siklus pull — dipakai UI dan diasersi oleh test. */
export interface PullDeltaResult {
  /** `syncedAt` baru dari server; menjadi `since` pada pull berikutnya. */
  syncedAt: string;
  products: number;
  outlets: number;
  invoices: number;
}

export interface EnqueueMutationInput {
  entity: OutboxEntity;
  endpoint: string;
  method: MutationMethod;
  /** Objek biasa — usecase yang meng-`stringify`, pemanggil tidak perlu tahu. */
  payload: unknown;
  /**
   * WAJIB bila payload-nya membawa foto (§17.3) — key berkas memuatnya, dan perangkat
   * tidak punya sumber lain saat menyusunnya di lapangan tanpa sinyal.
   *
   * Layar yang mengantre memang sedang berada di dalam sebuah trip, jadi ia selalu tahu
   * nilainya; yang TIDAK boleh adalah membacanya nanti saat push, ketika trip yang berjalan
   * mungkin sudah berganti.
   */
  photoTripId?: string | null;
}
