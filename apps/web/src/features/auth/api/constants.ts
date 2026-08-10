/**
 * Nama cookie sesi httpOnly Aneka (§2.5). Diisolasi di sini agar bebas dependensi
 * (hindari impor sirkular). Prod HTTPS memakai prefix `__Host-`, tapi FE cukup memakai
 * satu nama baca — backend yang menetapkan nama saat set. TTL cookie DITENTUKAN backend
 * (rememberMe → persisten; else session cookie), tidak di-hardcode di FE.
 */
export const SESSION_COOKIE_NAME = "asnack_sid";
