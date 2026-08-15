import { ERROR_CODES, ERROR_MESSAGES, type ErrorCode } from "@anekasnack/constants";
import type { ApiResponse } from "@anekasnack/types";

/**
 * Helper error terpusat (§5.4) — petakan `errors.code` envelope ke pesan Indonesia.
 * UI cabang berdasar code; validasi 400 (field→message) dipetakan ke error field.
 *
 * Dipakai jalur MUTASI (Server Action, lewat `messageFor`) MAUPUN jalur BACA
 * (`serverApiGet`, lewat `messageForCode`) supaya kedua arah bicara bahasa yang sama.
 */

/**
 * Kegagalan yang lahir DI SISI FE dan tak punya `errors.code` dari backend: backend
 * tak terjangkau, atau responsnya menyimpang dari kontrak. Sengaja diberi kode juga
 * supaya pemanggil bisa mencabangkan (mis. tawarkan "coba lagi") tanpa mencocokkan string pesan.
 */
export const LOCAL_ERROR_CODES = {
  NETWORK_UNAVAILABLE: "NETWORK_UNAVAILABLE",
  CONTRACT_MISMATCH: "CONTRACT_MISMATCH",
} as const;

export type LocalErrorCode = (typeof LOCAL_ERROR_CODES)[keyof typeof LOCAL_ERROR_CODES];

const LOCAL_ERROR_MESSAGES: Record<LocalErrorCode, string> = {
  NETWORK_UNAVAILABLE: "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
  CONTRACT_MISMATCH: "Respons server tidak sesuai kontrak. Laporkan bila terus berulang.",
};

export const GENERIC_ERROR_MESSAGE = "Terjadi kesalahan, coba lagi.";

export function errorCodeOf(res: ApiResponse<unknown>): string | undefined {
  return res.errors && typeof res.errors === "object" ? res.errors.code : undefined;
}

/**
 * Bentuk `errors` pada validasi 400: `{ code: "VALIDATION_FAILED", fields: {...} }`.
 *
 * Peta field disarangkan sejak backend memperbaiki tabrakan kunci — dulu ia ditaruh
 * langsung di `errors`, sehingga field yang KEBETULAN bernama `code` (kode outlet)
 * menyamar sebagai kode error. Lihat `ApiResponse.validationError` di snack-common.
 */
interface ValidationErrors {
  fields?: unknown;
}

/**
 * Code → pesan Indonesia. `fallback` (biasanya `message` dari server) dipakai saat
 * code tidak dikenal — code baru dari backend tidak boleh membuat UI kehilangan pesan.
 *
 * **Kode BACKEND dipetakan di `@anekasnack/constants` (`ERROR_MESSAGES`), bukan di sini.**
 * Cabang pertama di bawah sudah membacanya, jadi kode baru yang mendarat di paket itu
 * langsung punya pesannya tanpa satu baris pun berubah di `apps/web` — mis.
 * `OUTLET_HAS_OUTSTANDING_RECEIVABLE` (422, penolakan hapus outlet yang masih berpiutang,
 * UC-O-20 E3). Menyalinnya ke `LOCAL_ERROR_MESSAGES` di bawah hanya melahirkan salinan
 * kedua kalimat yang sama, DAN salinan yang tak pernah terpakai: cabang `ERROR_MESSAGES`
 * selalu menang lebih dulu. `LOCAL_ERROR_MESSAGES` khusus kegagalan yang lahir di sisi FE
 * dan memang tak punya `errors.code` dari backend.
 */
export function messageForCode(code: string | undefined, fallback?: string): string {
  if (code && code in ERROR_MESSAGES) return ERROR_MESSAGES[code as ErrorCode];
  if (code && code in LOCAL_ERROR_MESSAGES) return LOCAL_ERROR_MESSAGES[code as LocalErrorCode];
  return fallback?.trim() || GENERIC_ERROR_MESSAGE;
}

/**
 * Pesan untuk jalur MUTASI (Server Action).
 *
 * Berbeda satu hal dari `messageForCode`: `VALIDATION_FAILED` **tanpa** peta
 * `errors.fields` memakai `message` server apa adanya. Kode itu dipakai backend untuk dua
 * hal yang sama sekali berbeda — isian yang salah (selalu disertai `fields`, dan sorotan
 * per-field itulah yang menerangkan) DAN penolakan bisnis yang tak menunjuk isian mana
 * pun. Contoh yang membuat aturan ini lahir: `POST /trips/{id}/close` menolak dengan
 * "Van masih berisi 4 pcs; gudang harus mengosongkannya…", satu-satunya keterangan yang
 * dipunya owner — dan dulu tergantikan "Ada isian yang belum benar" pada dialog yang
 * seluruh isiannya sudah benar.
 *
 * `messageForCode` (jalur BACA, `serverApiGet`) sengaja TIDAK ikut: responsnya tak pernah
 * membawa `fields`, jadi aturan yang sama di sana akan membuka pesan server untuk seluruh
 * kegagalan baca — persis yang dihindari katalog §16.2.
 */
export function messageFor(res: ApiResponse<unknown>): string {
  const code = errorCodeOf(res);
  if (code === ERROR_CODES.VALIDATION_FAILED && !fieldErrorsOf(res)) {
    const dariServer = res.message?.trim();
    if (dariServer) return dariServer;
  }
  return messageForCode(code, res.message);
}

/**
 * Cadangan saat backend membalas status error TANPA `errors.code` (mis. 502 dari proxy
 * atau halaman error framework). Tanpa ini semua kegagalan itu rata jadi satu pesan
 * generik dan pemanggil kehilangan kemampuan membedakan "sesi habis" dari "server rusak".
 */
export function codeFromStatus(status: number): string | undefined {
  if (status === 401) return ERROR_CODES.AUTH_TOKEN_INVALID;
  if (status === 403) return ERROR_CODES.PERMISSION_DENIED;
  if (status === 404) return ERROR_CODES.RESOURCE_NOT_FOUND;
  return undefined;
}

/**
 * Ekstrak field→message map dari validasi 400.
 *
 * Membaca `errors.fields`, BUKAN sisa kunci di `errors`. Versi lama menyaring
 * `k !== "code"` dan karenanya membuang error milik field bernama `code` — isian Kode
 * outlet tak pernah tersorot meski server menolaknya. Menyaring nilai non-string
 * tetap dipertahankan: satu field rusak tak boleh menjatuhkan seluruh peta.
 */
export function fieldErrorsOf(res: ApiResponse<unknown>): Record<string, string> | undefined {
  const fields = (res.errors as ValidationErrors | null | undefined)?.fields;
  if (!fields || typeof fields !== "object") return undefined;
  const entries = Object.entries(fields).filter(([, v]) => typeof v === "string");
  return entries.length ? (Object.fromEntries(entries) as Record<string, string>) : undefined;
}
