/**
 * Primitif domain-agnostik dipakai lintas paket & app.
 * Konvensi Aneka: uang = integer Rupiah (tanpa desimal); waktu disimpan UTC dan
 * ditampilkan memakai zona pembuatan dokumen — konversinya hanya di lapisan
 * `@anekasnack/format`, dan WIB cuma default bagi waktu yang tak punya zona.
 */

/** Integer Rupiah. Uang selalu disimpan sebagai bilangan bulat (FE §2.9). */
export type Rupiah = number;

/** ISO-8601 date-time, mis. "2026-06-01T08:30:00" (naif UTC dari backend). */
export type ISODateString = string;

/** ISO date (tanpa waktu), mis. "2026-06-01". */
export type ISODate = string;

/**
 * Id zona waktu IANA, mis. "Asia/Makassar" — id WILAYAH, bukan offset.
 *
 * Backend hanya menerima nilai yang ada di `ZoneId.getAvailableZoneIds()`, tepat
 * karena bentuk offset (`"GMT+7"`) membuat `Intl.DateTimeFormat` melempar
 * `RangeError`. Jadi setiap nilai bertipe ini aman dilewatkan ke `Intl`.
 */
export type IanaTimeZone = string;

/** UUID string (v4). */
export type UUID = string;

/** Discriminated result untuk operasi yang bisa gagal dengan kode error diketahui. */
export type Result<T = void, E = string> =
  | ({ ok: true } & (T extends void ? Record<never, never> : { value: T }))
  | { ok: false; error: E };

/** Bentuk sukses/gagal ringan. */
export interface ActionResult<E = string> {
  ok: boolean;
  error?: E;
}
