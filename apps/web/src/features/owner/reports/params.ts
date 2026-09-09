/**
 * State URL laporan Owner (§10.A.2 / UC-O-22) — MURNI, tanpa `"use client"`/`server-only`.
 *
 * Seluruh filter hidup di URL supaya periode yang sedang dibaca bisa dikirim apa adanya
 * ke orang lain dan tombol Back mengembalikan laporan yang sama, bukan periode baku.
 *
 * Ketiga filter di sini PERSIS yang dilayani `GET /foc-transactions`. Tidak ditambahkan
 * filter buatan: Spring mengabaikan query param yang tak terdaftar **tanpa error**, jadi
 * filter yang tidak dilayani backend akan tampak bekerja lalu diam-diam melaporkan
 * seluruh periode.
 */
import type { FocReason } from "@anekasnack/types";
import { FOC_REASONS } from "@anekasnack/constants";

/** Sama dengan `@PageableDefault(size = 20)` di controller. */
export const FOC_PAGE_SIZE = 20;

/** Panjang periode baku, dalam hari (inklusif kedua ujungnya). */
export const FOC_DEFAULT_DAYS = 30;

export interface FocQuery {
  dateFrom: string;
  dateTo: string;
  reason: FocReason | "";
  page: number;
}

type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

/** `YYYY-MM-DD` — bentuk yang diterima `@DateTimeFormat(ISO.DATE)` di controller. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const dateOf = (raw: RawParam): string => {
  const value = firstOf(raw);
  return ISO_DATE.test(value) ? value : "";
};

/** `Date` → `YYYY-MM-DD` dari komponen LOKALnya. */
const toIsoDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;

/**
 * Periode baku: 30 hari terakhir, inklusif hari ini.
 *
 * **Dihitung dari komponen LOKAL, bukan lewat `toISOString()`.** `toISOString()` menggeser
 * ke UTC, dan di WIB itu memundurkan tanggal sehari untuk sebagian besar jam kerja —
 * laporan yang membuka pukul 08:00 lalu kehilangan hari ini adalah cacat yang hanya
 * muncul di zona tertentu, jadi ia lolos dari pemeriksaan siapa pun yang tidak
 * menjalankannya di sana. Alasan yang sama sudah ditulis di `shared/ui/date-picker.tsx`.
 *
 * Konstruktor `new Date(y, m, d - 29)` sengaja dibiarkan menangani lompatan bulan &
 * tahunnya sendiri — pengurangan hari secara manual adalah tempat lahirnya laporan yang
 * benar sebelas bulan dalam setahun.
 */
export function defaultFocRange(now: Date = new Date()): { dateFrom: string; dateTo: string } {
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (FOC_DEFAULT_DAYS - 1));
  return { dateFrom: toIsoDate(from), dateTo: toIsoDate(to) };
}

/**
 * Baca query laporan FOC dari `searchParams`.
 *
 * Periode baku hanya dipakai bila KEDUA ujungnya kosong. Mengisi ujung yang hilang saat
 * pengguna sengaja membuka salah satunya ("sejak 1 Januari, sampai kapan pun") akan
 * memotong laporannya di tanggal yang tidak pernah ia minta — dan potongan itu terlihat
 * seperti data yang tidak ada, bukan seperti filter yang bekerja.
 */
export function parseFocQuery(sp: Record<string, RawParam>): FocQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  const reason = firstOf(sp.reason) as FocReason;

  const rawFrom = dateOf(sp.dateFrom);
  const rawTo = dateOf(sp.dateTo);
  const fallback = !rawFrom && !rawTo ? defaultFocRange() : { dateFrom: "", dateTo: "" };

  const dateFrom = rawFrom || fallback.dateFrom;
  const dateTo = rawTo || fallback.dateTo;

  return {
    dateFrom,
    // Rentang terbalik dikosongkan ujung atasnya, bukan ditukar diam-diam: menukar
    // membuat layar menampilkan rentang yang TIDAK diminta siapa pun dan terlihat benar.
    dateTo: dateFrom && dateTo && dateTo < dateFrom ? "" : dateTo,
    // Alasan tak dikenal DIBUANG, bukan diteruskan: Spring membalas 400 untuk enum yang
    // tak cocok, sehingga satu huruf salah di URL menjatuhkan seluruh laporan.
    reason: FOC_REASONS.includes(reason) ? reason : "",
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0,
  };
}

/**
 * Rakit URL laporan dari query + perubahan.
 *
 * `page` di-RESET ke 0 pada setiap perubahan filter kecuali perubahan `page` sendiri —
 * berpindah periode saat berada di halaman 3 hampir selalu menghasilkan daftar kosong,
 * yang terbaca sebagai "tidak ada FOC" alih-alih "halaman 3 dari hasil baru tidak ada".
 *
 * Tanggal SELALU ditulis ke URL, termasuk ketika nilainya masih periode baku. Baku itu
 * bergerak mengikuti hari, jadi tautan tanpa tanggal berarti hal yang berbeda besok —
 * dan laporan yang dikirim ke orang lain harus menunjukkan periode yang sama dengan yang
 * dilihat pengirimnya.
 */
export function buildReportsHref(
  current: FocQuery,
  patch: Partial<FocQuery> = {},
  /**
   * Halaman riwayat ekspor yang sedang dibuka. Diteruskan supaya mengganti filter FOC
   * tidak diam-diam melempar pembaca kembali ke halaman 1 riwayat ekspornya — kedua
   * bagian tinggal di URL yang SAMA, jadi perakit href yang mengabaikan param tetangganya
   * akan membuangnya pada setiap klik.
   */
  exportPage = 0,
): string {
  const next: FocQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const qs = new URLSearchParams();
  if (next.dateFrom) qs.set("dateFrom", next.dateFrom);
  if (next.dateTo) qs.set("dateTo", next.dateTo);
  if (next.reason) qs.set("reason", next.reason);
  if (next.page > 0) qs.set("page", String(next.page));
  if (exportPage > 0) qs.set("exportPage", String(exportPage));

  const query = qs.toString();
  return query ? `/owner/reports?${query}` : "/owner/reports";
}

/** Sama dengan `@PageableDefault(size = 10)` di `ReportExportController.list`. */
export const EXPORT_HISTORY_PAGE_SIZE = 10;

/**
 * State URL riwayat ekspor (UC-O-26 §19) — satu-satunya paramnya adalah halaman.
 *
 * Saringan pembuatan ekspor sengaja TIDAK di URL, berbeda dari filter FOC di atasnya:
 * yang di sana menentukan APA YANG TAMPIL sehingga tautannya bermakna bagi penerima,
 * sedangkan yang di sini adalah isian sebuah FORM yang hasilnya sudah tersimpan sebagai
 * baris job. Menaruh draf form di URL membuat setiap ketikan menulis riwayat browser, dan
 * tombol Back lalu menyusuri isian alih-alih meninggalkan halaman.
 */
export interface ExportQuery {
  page: number;
}

export function parseExportQuery(sp: Record<string, RawParam>): ExportQuery {
  const raw = Number.parseInt(firstOf(sp.exportPage), 10);
  return { page: Number.isFinite(raw) && raw > 0 ? raw : 0 };
}

/**
 * Href untuk berpindah halaman riwayat ekspor, MEMPERTAHANKAN seluruh filter FOC.
 *
 * Kebalikan arah dari `buildReportsHref`, dan alasannya sama: kedua bagian tinggal di URL
 * yang sama, jadi masing-masing perakit href wajib membawa param milik tetangganya.
 */
export function buildExportHistoryHref(focQuery: FocQuery, page: number): string {
  return buildReportsHref(focQuery, { page: focQuery.page }, page);
}

/**
 * Apakah laporan sedang menyimpang dari periode baku — penentu munculnya "Setel ulang".
 *
 * Dibandingkan terhadap `defaultFocRange()` yang dihitung ulang di sini, bukan terhadap
 * "URL kosong": setelah interaksi pertama URL SELALU memuat tanggal (lihat
 * `buildReportsHref`), jadi memeriksa kosong-tidaknya URL akan menganggap periode baku
 * sebagai filter aktif.
 */
export function hasNonDefaultFocFilter(query: FocQuery): boolean {
  const base = defaultFocRange();
  return Boolean(
    query.reason || query.dateFrom !== base.dateFrom || query.dateTo !== base.dateTo,
  );
}
