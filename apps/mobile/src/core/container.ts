import { env } from "@/src/config/env";
import { cryptoId, systemClock } from "@/src/adapters/system";
import { fieldDocsCache, stockSnapshot, tripContext } from "@/src/adapters/field-docs";
import { fileUploader } from "@/src/adapters/files";
import { httpTransport, mockTransport } from "@/src/adapters/http-transport";
import { outboxAdapter } from "@/src/adapters/outbox";
import { syncCache } from "@/src/adapters/sync-cache";
import { syncPullTransport } from "@/src/adapters/sync-pull-transport";
import type { PushOutboxDeps } from "./usecases/push-outbox";
import type { EnqueueMutationDeps } from "./usecases/enqueue-mutation";
import type { PullDeltaDeps } from "./usecases/pull-delta";
import type { CreateTitipDeps } from "./usecases/create-titip";
import type { CancelMutationDeps } from "./usecases/cancel-mutation";
import type { RetryMutationDeps } from "./usecases/retry-mutation";

/**
 * Composition root — SATU-SATUNYA tempat yang tahu implementasi konkret di balik
 * port. Usecase sendiri tetap buta terhadap SQLite, HTTP, dan `env`.
 *
 * Mengganti backing store (mis. SQLite → op-sqlite) atau melepas mode mock =
 * mengganti isian di file ini, bukan menyunting logic usecase.
 */

export const pushOutboxDeps: PushOutboxDeps = {
  outbox: outboxAdapter,
  // MOCK-ONLY: satu-satunya percabangan mock yang tersisa di jalur push.
  transport: env.useMock ? mockTransport : httpTransport,
  clock: systemClock,
  /*
   * TIDAK ikut bercabang mock, dan itu disengaja: mode mock memang tak punya jalur foto
   * sama sekali (fitur berkas lahir SESUDAH keputusan "tanpa mock baru", 13 Agu 2026), jadi
   * tidak ada entri berfoto yang akan mencapainya. Menambahkan cabang palsu di sini hanya
   * menciptakan jalur kedua yang tak pernah dipakai — dan yang tak pernah dipakai tak
   * pernah ketahuan salah.
   */
  files: fileUploader,
};

export const pullDeltaDeps: PullDeltaDeps = {
  transport: syncPullTransport,
  cache: syncCache,
};

export const enqueueMutationDeps: EnqueueMutationDeps = {
  outbox: outboxAdapter,
  clock: systemClock,
  id: cryptoId,
};

/**
 * Tindakan pemilik antrean atas entrinya sendiri — batalkan & coba lagi (tab Sinkron).
 *
 * SATU objek untuk kedua usecase: bentuk yang lebih lebar tetap memenuhi kontrak keduanya,
 * dan konstanta kedua yang nyaris identik hanya menambah tempat yang bisa menyimpang saat
 * port-nya bertambah — persis yang terjadi ketika pembatalan mulai ikut membuang baris
 * optimistic dan berkas fotonya.
 *
 * Yang TIDAK ada di sini adalah pagar konkurensi terhadap siklus push yang sedang berjalan:
 * `sync/` berada di ATAS `core/`, jadi usecase tidak boleh mengenalnya. Pagar itu dipasang
 * di layar (`features/sync`), yang memang boleh membaca `isPushing()`.
 */
export const outboxEntryDeps: RetryMutationDeps & CancelMutationDeps = {
  outbox: outboxAdapter,
  clock: systemClock,
  docs: fieldDocsCache,
  files: fileUploader,
  stock: stockSnapshot,
  trip: tripContext,
};

/**
 * Mutasi lapangan sales (§6.2–6.4, §12).
 *
 * SATU objek untuk keempat usecase — biaya, titip, ambil titip, ambil cargo — karena
 * keempatnya memang membutuhkan rakitan yang sama persis, dan empat konstanta identik
 * hanya menambah tempat yang bisa menyimpang saat port-nya bertambah.
 *
 * Tak ada percabangan `env.useMock` di sini: mode mock ditangani di lapisan yang TEPAT —
 * `transport` pada `pushOutboxDeps` (mutasi dianggap terkirim) dan short-circuit pada
 * jalur baca data lapangan (`src/sync/field.ts`). Menambahkannya di sini akan membuat mode
 * mock melewati
 * jalur data yang berbeda dari mode nyata, dan justru itu yang membuat mock kehilangan
 * artinya sebagai pembuktian.
 */
export const fieldMutationDeps: CreateTitipDeps = {
  outbox: outboxAdapter,
  cache: fieldDocsCache,
  trip: tripContext,
  clock: systemClock,
  id: cryptoId,
  // Hanya `createTitip` yang memakainya — ia satu-satunya jalur yang MENGELUARKAN barang
  // dari van, jadi satu-satunya yang bisa ditolak server karena stok kurang. Tetap
  // dirakit di objek yang sama supaya tidak ada konstanta kedua yang nyaris identik.
  stock: stockSnapshot,
};
