import { uuid } from "@anekasnack/calc";
import type { ClockPort, IdPort } from "@/src/core/ports";

/**
 * Adapter untuk sumber non-deterministik. Kecil, tapi inilah yang membuat
 * usecase bisa diuji: test menyuntik jam beku dan id berurutan.
 */

export const systemClock: ClockPort = {
  now: () => new Date(),
  /**
   * Zona PERANGKAT, dibaca dari Intl. Sales lintas provinsi benar-benar berpindah zona
   * (Padang Panjang WIB → Makassar WITA), dan dokumen harus tampil pada jam tempat ia
   * dicatat — bukan pada jam kantor pusat.
   *
   * Jatuh ke WIB bila runtime tak mengembalikan apa pun: `createdTz` WAJIB `@NotBlank` di
   * backend, jadi string kosong akan membuat seluruh mutasi ditolak 400 — kegagalan yang
   * jauh lebih buruk daripada zona yang meleset.
   */
  timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta",
};

export const cryptoId: IdPort = {
  uuid,
};
