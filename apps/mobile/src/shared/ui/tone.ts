/**
 * Kosakata warna status — SATU tempat, dipakai `IconBadge`, `Chip`, dan `EmptyState`.
 *
 * Pasangannya selalu `*-soft` (latar) dengan `*-strong` (teks/ikon di atasnya). Keduanya
 * memang dirancang berpasangan di `packages/theme`: menukar latar dengan warna dasar
 * (`bg-success`) membuat teks di atasnya kehilangan kontras di tema gelap, dan itu jenis
 * kerusakan yang tak terlihat selama yang mengetiknya memakai tema terang.
 *
 * `netral` sengaja BUKAN sebuah warna status — ia latar `muted`, dipakai saat sebuah baris
 * tidak sedang mengatakan apa-apa tentang keadaan (mis. nomor urut, ikon menu).
 */
export type Tone = "primary" | "success" | "warning" | "danger" | "info" | "netral";

/** Latar lembut. Kelas STATIS — Tailwind memindai berkas, bukan nilai runtime. */
export const TONE_BG: Record<Tone, string> = {
  primary: "bg-primary-soft",
  success: "bg-success-soft",
  warning: "bg-warning-soft",
  danger: "bg-danger-soft",
  info: "bg-info-soft",
  netral: "bg-muted",
};

/** Teks & ikon di atas latar lembut di atas. */
export const TONE_FG: Record<Tone, string> = {
  primary: "text-primary-strong",
  success: "text-success-strong",
  warning: "text-warning-strong",
  danger: "text-danger-strong",
  info: "text-info-strong",
  netral: "text-muted-foreground",
};
