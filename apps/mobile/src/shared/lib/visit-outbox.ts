import type { OutboxEntry } from "@/src/core/types";

/**
 * Menautkan entri antrean ke KUNJUNGAN yang ditunjuknya.
 *
 * <b>Turun ke `shared/lib` pada 1 Sep 2026</b>, saat pembatalan kunjungan (§7.4) mendarat.
 * Sebelumnya aturannya tinggal di `features/sync/visit-queue.ts` dan hanya melayani
 * pengelompokan kartu antrean. Kini fitur `activity` membutuhkan aturan yang SAMA untuk
 * menahan pembatalan selama kunjungannya masih punya entri yang belum terkirim — dan
 * `features/*` dilarang saling impor, jadi `shared/` satu-satunya jalan yang tidak
 * menduplikasi aturannya.
 *
 * Menyalinnya akan menyimpang tepat pada bagian yang jarang disentuh: bentuk kedua di bawah.
 */

function readPayload(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function readString(payload: Record<string, unknown> | null, key: string): string | null {
  const value = payload?.[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * Kunjungan yang ditunjuk sebuah entri.
 *
 * Dua bentuk, dan keduanya perlu: entri `ACTIVITY` MEMBUAT kunjungan (id-nya di `id`),
 * sedangkan lima entri lain MENUNJUKnya (`activityId`). Membaca `activityId` saja akan
 * menjatuhkan justru check-in-nya — kartu outlet lalu berdiri tanpa langkah pertama, atau
 * tak berdiri sama sekali karena tak ada entri yang mengaku miliknya. Pada jalur pembatalan,
 * kelalaian yang sama membuat check-in yang masih mengantre lolos dari pagar lalu terkirim
 * SESUDAH kunjungannya dibatalkan.
 */
export function activityIdOf(entry: OutboxEntry): string | null {
  const payload = readPayload(entry.payload);
  if (entry.entity === "ACTIVITY") return readString(payload, "id");
  return readString(payload, "activityId");
}

/**
 * Entri yang masih HARUS terkirim untuk sebuah kunjungan — yang menunggu maupun yang macet.
 *
 * Yang sudah `synced` tidak dihitung: ia dokumen yang sudah dikenal server, dan justru itulah
 * yang akan dibalik oleh pembatalan.
 */
export function pendingEntriesOfVisit(
  entries: OutboxEntry[],
  activityId: string,
): OutboxEntry[] {
  return entries.filter(
    (entry) => entry.status !== "synced" && activityIdOf(entry) === activityId,
  );
}
