/**
 * Format tampilan Aneka — SATU-SATUNYA tempat `Intl.NumberFormat`/tanggal.
 * App JANGAN re-implement. Keputusan terkunci: uang = integer Rupiah; waktu
 * disimpan UTC, DITAMPILKAN WIB (Asia/Jakarta).
 */
import type { ISODateString, Rupiah } from "@anekasnack/types";

/** Zona tampilan tetap (WIB). */
export const DISPLAY_TIME_ZONE = "Asia/Jakarta";
const LOCALE = "id-ID";

/**
 * Backend mengirim timestamp naif tanpa offset (mis. "2026-05-27T10:30:00") yang
 * bermakna UTC. `new Date()` menafsirkannya sebagai waktu LOKAL runtime — salah.
 * Normalisasi: bila string tak punya penanda zona, tambakan "Z" agar ditafsir UTC,
 * lalu ditampilkan di WIB.
 */
const toUtcDate = (iso: ISODateString): Date => {
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso);
  return new Date(hasZone ? iso : `${iso}Z`);
};

/** Format Rupiah id-ID, mis. 15000 → "Rp 15.000". Tampilan saja (bukan otoritas uang). */
export const formatCurrency = (val: Rupiah | null | undefined): string =>
  new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(val || 0);

/** Rupiah ringkas: "Rp 18,4 jt", "Rp 1,2 m". < 1 juta → {@link formatCurrency}. */
export const formatCurrencyCompact = (val: Rupiah | null | undefined): string => {
  const n = val || 0;
  if (n >= 1_000_000_000) return "Rp " + (n / 1_000_000_000).toFixed(1).replace(".", ",") + " m";
  if (n >= 1_000_000) return "Rp " + (n / 1_000_000).toFixed(1).replace(".", ",") + " jt";
  return formatCurrency(n);
};

/**
 * Tanda di depan angka yang sudah di-`Math.abs`. "+" hanya bila `signed`; nilai nol
 * tidak pernah bertanda.
 */
const signPrefix = (n: number, signed: boolean): string => {
  if (n < 0) return "-";
  return n > 0 && signed ? "+" : "";
};

/**
 * Selisih Rupiah ringkas dengan tanda: 2200000 → "+Rp 2,2 jt", -350000 → "-Rp 350.000".
 *
 * Ada di sini, bukan di komponen, karena `formatCurrencyCompact` tidak menangani
 * nilai negatif (perbandingan `>= 1_000_000` selalu gagal) — merakit tandanya di
 * layar akan menghasilkan "-Rp 2.200.000" untuk nilai yang seharusnya ringkas.
 * Angkanya sendiri TETAP datang dari backend; ini murni tampilan.
 */
export const formatCurrencyDelta = (val: number | null | undefined): string => {
  const n = val || 0;
  return signPrefix(n, true) + formatCurrencyCompact(Math.abs(n));
};

/**
 * Persen id-ID, maksimum 1 desimal: 8 → "8%", 8.4 → "8,4%", -3 → "-3%".
 * `signed` menambahkan "+" untuk nilai positif (dipakai chip pembanding dashboard).
 */
export const formatPercent = (
  val: number | null | undefined,
  opts?: { signed?: boolean },
): string => {
  const n = val || 0;
  const digits = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 }).format(Math.abs(n));
  return `${signPrefix(n, opts?.signed ?? false)}${digits}%`;
};

/** Angka id-ID dengan pemisah ribuan, 1000000 → "1.000.000" (tanpa "Rp"). */
export const formatNumber = (val: number | null | undefined): string =>
  new Intl.NumberFormat(LOCALE).format(val || 0);

export const formatDateTime = (iso: ISODateString): string =>
  toUtcDate(iso).toLocaleString(LOCALE, {
    timeZone: DISPLAY_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export const formatDate = (iso: ISODateString): string =>
  toUtcDate(iso).toLocaleDateString(LOCALE, {
    timeZone: DISPLAY_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

/** Tanggal lengkap berhari, mis. "Sabtu, 25 Juli 2026" — dipakai header layar back-office. */
export const formatDateFull = (iso: ISODateString): string =>
  toUtcDate(iso).toLocaleDateString(LOCALE, {
    timeZone: DISPLAY_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export const formatTime = (iso: ISODateString): string =>
  toUtcDate(iso).toLocaleTimeString(LOCALE, {
    timeZone: DISPLAY_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });

/** Kelompokkan digit dengan pemisah ribuan: "1000000" → "1.000.000". */
export const groupDigits = (text: string | number | null | undefined): string => {
  const digits = String(text ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

/** Parse teks currency ber-grup kembali ke integer Rupiah. */
export const parseCurrency = (text: string | number | null | undefined): Rupiah =>
  parseInt(String(text ?? "").replace(/\D/g, ""), 10) || 0;
