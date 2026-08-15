/**
 * Skema outbox mobile — amplop mutasi tertunda yang di-push per-endpoint dengan
 * `X-Idempotency-Key` (urutan §15.3). Divalidasi sebelum enqueue & sebelum push.
 */
import { z } from "zod";
import { uuidSchema } from "./common";

/**
 * Tipe entity outbox, urut dependency push (§15.3).
 *
 * Enum ini TERTUTUP dan divalidasi sebelum enqueue, jadi entity yang absen di sini
 * bukan sekadar "belum didukung" — mutasinya secara harfiah tidak bisa diantrekan.
 * Empat nilai trip (13 Agu 2026) ditambahkan justru karena itu: tanpanya seluruh sisi
 * lapangan §6 mustahil dikerjakan offline.
 */
export const outboxEntitySchema = z.enum([
  "OUTLET",
  "TOPUP_REQUEST",
  "CARGO_PICKUP",
  "ACTIVITY",
  "QUOTATION",
  "RECEIPT",
  "EXPENSE",
  "ACTIVITY_PHOTO",
  "TITIP",
  "TITIP_PICKUP",
  "CHECKOUT",
]);
export type OutboxEntity = z.infer<typeof outboxEntitySchema>;

export const outboxItemSchema = z.object({
  clientId: uuidSchema,
  entity: outboxEntitySchema,
  endpoint: z.string().min(1),
  method: z.enum(["POST", "PUT", "PATCH", "DELETE"]),
  idempotencyKey: uuidSchema,
  payload: z.unknown(),
  createdAt: z.string(),
  syncedAt: z.string().nullish(),
  attemptCount: z.number().int().nonnegative().default(0),
  lastError: z.string().nullish(),
});
export type OutboxItem = z.infer<typeof outboxItemSchema>;

/**
 * Urutan push berdasar entity (§15.3).
 *
 * Urutannya BUKAN selera, dan bukan pula sekadar "yang lama dulu". Tiga aturan yang
 * menentukannya, semuanya berasal dari penolakan yang akan terjadi di server bila
 * urutannya dibalik:
 *
 * 1. **Stok MASUK van mendahului yang memakainya.** `CARGO_PICKUP` memindahkan barang
 *    dari `CARGO_IN_TRANSIT` ke van; dokumen penjualan di bawahnya mengurangi van yang
 *    sama. Dikirim terbalik, penjualan yang sah di lapangan ditolak 422
 *    `STOCK_INSUFFICIENT` hanya karena barangnya belum tercatat masuk.
 * 2. **Stok KELUAR van menyusul sesudahnya.** `TITIP` memarkir sisa muatan; menitipkan
 *    lebih dulu berarti barang yang baru saja terjual sudah tak ada di van.
 * 3. **Dokumen turunan menyusul induknya.** `TITIP_PICKUP` menunjuk `titipId`, jadi ia
 *    harus SESUDAH `TITIP` — mengambil dari titipan yang belum tercipta adalah 404
 *    permanen, bukan gangguan sementara yang membaik bila diulang. Alasan yang sama
 *    menaruh `CARGO_PICKUP` sesudah `TOPUP_REQUEST`: pengambilan cargo yang lahir dari
 *    sebuah permintaan top-up tak boleh mendahului permintaannya.
 *
 * `TOPUP_REQUEST` sendiri diletakkan paling depan karena ia satu-satunya di kelompok ini
 * yang TIDAK menyentuh stok sama sekali — mendahulukannya tidak pernah merugikan.
 */
export const OUTBOX_PUSH_ORDER: OutboxEntity[] = [
  "OUTLET",
  "TOPUP_REQUEST",
  "CARGO_PICKUP",
  "ACTIVITY",
  "QUOTATION",
  "RECEIPT",
  "EXPENSE",
  "ACTIVITY_PHOTO",
  "TITIP",
  "TITIP_PICKUP",
  "CHECKOUT",
];
