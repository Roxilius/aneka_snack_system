import type { UUID } from "@anekasnack/types";

/**
 * UUID v4 untuk kunci idempotensi outbox (`X-Idempotency-Key`, API_CONTRACT §3).
 *
 * Kunci ini WAJIB stabil lintas retry — dibuat sekali saat mutasi di-antrikan,
 * lalu dipakai ulang apa adanya oleh setiap percobaan push. Membuat kunci baru
 * saat retry akan membuat server memproses transaksi yang sama dua kali.
 *
 * Memakai `crypto.randomUUID` bila tersedia (Node 18+, Hermes baru), dengan
 * fallback Math.random untuk runtime lawas.
 */
export function uuid(): UUID {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID() as UUID;
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  }) as UUID;
}
