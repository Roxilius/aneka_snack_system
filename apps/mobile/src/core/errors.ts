/**
 * Kegagalan domain milik lapisan `core/` — bebas framework, sama seperti `types.ts`.
 */

/**
 * Kegagalan yang TIDAK akan membaik bila diulang.
 *
 * Ada karena `pushOutbox` memperlakukan setiap lemparan sebagai gangguan sementara:
 * entri dicoba lagi sampai `MAX_ATTEMPTS`. Untuk kegagalan seperti payload outbox yang
 * rusak dan tak bisa di-`JSON.parse`, lima percobaan itu pasti gagal semuanya — memakan
 * kuota retry, menunda entri lain di belakangnya, dan menutupi sebab aslinya di balik
 * "gagal jaringan". Entri yang melempar error ini langsung diparkir `needs_review`
 * supaya persoalannya terlihat, bukan terkubur.
 *
 * Ini BUKAN untuk penolakan server (4xx): itu urusan kontrak HTTP, dan sebagian di
 * antaranya (mis. 409 idempotency) justru aman diulang.
 */
export class PermanentDispatchError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "PermanentDispatchError";
  }
}
