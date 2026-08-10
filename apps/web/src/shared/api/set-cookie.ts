/**
 * Parser header `Set-Cookie` — MURNI (tanpa `next/headers`, tanpa I/O) supaya bisa diuji.
 *
 * Dipakai BFF saat meneruskan cookie sesi dari backend/mock ke browser. Logikanya kecil
 * tapi rawan: nama cookie bisa berprefiks `__Host-`, value boleh mengandung `=`, dan
 * atribut `Max-Age` tidak selalu ada. Salah satu saja meleset → sesi tidak pernah
 * terpasang dan gejalanya muncul sebagai "login berhasil tapi tetap dilempar ke /login".
 *
 * Nama cookie diterima sebagai ARGUMEN: `shared/` adalah lapisan terbawah dan tidak boleh
 * mengimpor konstanta milik `features/auth`.
 */

export interface ParsedSetCookie {
  value: string;
  /** Detik, dari atribut `Max-Age`. Absen → cookie sesi (umur browser). */
  maxAge?: number;
}

/**
 * Cari satu cookie (menerima varian berprefiks `__Host-`) di daftar header `Set-Cookie`.
 * `null` bila tidak ada.
 */
export function findSetCookie(
  setCookies: readonly string[],
  name: string,
): ParsedSetCookie | null {
  for (const raw of setCookies) {
    const [pair, ...attrs] = raw.split(";").map((s) => s.trim());
    const eq = pair.indexOf("=");
    if (eq < 0) continue;

    const cookieName = pair.slice(0, eq);
    if (cookieName !== name && cookieName !== `__Host-${name}`) continue;

    // Value dipotong pada `=` PERTAMA saja — token opaque backend boleh memuat `=`.
    const value = pair.slice(eq + 1);
    const maxAgeAttr = attrs.find((a) => a.toLowerCase().startsWith("max-age="));
    const maxAge = maxAgeAttr ? Number.parseInt(maxAgeAttr.split("=")[1], 10) : Number.NaN;

    return Number.isFinite(maxAge) ? { value, maxAge } : { value };
  }
  return null;
}
