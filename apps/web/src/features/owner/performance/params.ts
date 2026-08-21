/**
 * State URL layar Performance per Sales (§14.5 / UC-O-23) — MURNI, tanpa
 * `"use client"`/`server-only`.
 *
 * Seluruh saringan DAN urutannya hidup di URL. Urutan ikut ke URL dengan sengaja:
 * peringkat yang diurut di browser tidak bisa dikirim ke orang lain, tidak kembali saat
 * tombol Back ditekan, dan — yang lebih tajam — bisa berselisih dengan grafik lima
 * teratas yang urutannya datang dari server. Dua susunan berbeda di satu layar, dan tak
 * ada yang terlihat salah.
 *
 * Keempat parameter di sini PERSIS yang dilayani `GET /performance/sales`. Tidak
 * ditambahkan saringan buatan: Spring mengabaikan query param yang tak terdaftar **tanpa
 * error**, jadi saringan yang tidak dilayani backend akan tampak bekerja lalu diam-diam
 * melaporkan seluruh periode.
 */

/** Preset periode §14.5 — BEDA dari dashboard (`today|month|year`), dan itu disengaja. */
export type PerformancePeriod = "today" | "week" | "month";

export const PERFORMANCE_PERIODS: readonly PerformancePeriod[] = [
  "today",
  "week",
  "month",
] as const;

export const PERFORMANCE_PERIOD_LABEL: Record<PerformancePeriod, string> = {
  today: "Hari ini",
  week: "Minggu ini",
  month: "Bulan ini",
};

/**
 * Kolom yang boleh dipakai mengurutkan — daftar yang sama dengan yang diterima backend.
 * Nilai di luar ini DIBUANG, bukan diteruskan: satu huruf salah di URL akan membuat
 * backend jatuh ke urutan bakunya sementara kepala tabel menyorot kolom yang lain.
 */
export const PERFORMANCE_SORT_KEYS = [
  "totalSales",
  "invoiceCount",
  "outletVisited",
  "focValue",
  "expenseTotal",
  "marginTrip",
  "avgActivityDurationMinutes",
  "outstandingReceivable",
  "tripCount",
  "salesName",
] as const;

export type PerformanceSortKey = (typeof PERFORMANCE_SORT_KEYS)[number];
export type PerformanceOrder = "asc" | "desc";

export const PERFORMANCE_PATHNAME = "/owner/performance";

/** Baku yang SAMA dengan backend — kalau berbeda, kolom tersorot tak cocok dengan angkanya. */
export const DEFAULT_PERFORMANCE_SORT: PerformanceSortKey = "totalSales";
export const DEFAULT_PERFORMANCE_ORDER: PerformanceOrder = "desc";

export interface PerformanceQuery {
  period: PerformancePeriod;
  /** Kosong berarti "pakai preset". Keduanya diisi atau tidak sama sekali — lihat di bawah. */
  dateFrom: string;
  dateTo: string;
  sortBy: PerformanceSortKey;
  order: PerformanceOrder;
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

/**
 * Baca query layar Performance dari `searchParams`.
 *
 * **Rentang sendiri hanya berlaku bila KEDUA ujungnya terisi** — aturan yang sama dengan
 * backend (§14.5). Satu ujung saja diabaikan seluruhnya dan periodenya kembali ke preset:
 * mengisi ujung yang hilang berarti memotong laporan di tanggal yang tidak pernah diminta
 * siapa pun, dan potongan itu terlihat seperti data yang tidak ada.
 *
 * **Rentang terbalik dikosongkan, bukan ditukar.** Menukar diam-diam membuat layar
 * menampilkan periode yang TIDAK diminta dan terlihat benar. Alasan yang sama sudah
 * ditulis di `features/owner/reports/params.ts`.
 */
export function parsePerformanceQuery(sp: Record<string, RawParam>): PerformanceQuery {
  const period = firstOf(sp.period) as PerformancePeriod;
  const sortBy = firstOf(sp.sortBy) as PerformanceSortKey;
  const order = firstOf(sp.order) as PerformanceOrder;

  const rawFrom = dateOf(sp.dateFrom);
  const rawTo = dateOf(sp.dateTo);
  const validRange = Boolean(rawFrom && rawTo && rawTo >= rawFrom);

  return {
    period: PERFORMANCE_PERIODS.includes(period) ? period : "month",
    dateFrom: validRange ? rawFrom : "",
    dateTo: validRange ? rawTo : "",
    sortBy: PERFORMANCE_SORT_KEYS.includes(sortBy) ? sortBy : DEFAULT_PERFORMANCE_SORT,
    order: order === "asc" ? "asc" : DEFAULT_PERFORMANCE_ORDER,
  };
}

/** Apakah query sedang memakai rentang sendiri (bukan preset). */
export const usesCustomRange = (query: PerformanceQuery): boolean =>
  Boolean(query.dateFrom && query.dateTo);

/**
 * Rakit URL layar dari query + perubahan.
 *
 * Rentang sendiri dan preset SALING MENIADAKAN di URL: begitu `dateFrom`/`dateTo` ditulis,
 * `period` dibuang, dan sebaliknya. Menyimpan keduanya membuat tab preset tersorot pada
 * periode yang tidak sedang dipakai — backend mendahulukan rentang, layar menampilkan
 * preset, dan yang membaca tak punya cara tahu mana yang benar.
 */
export function buildPerformanceHref(
  current: PerformanceQuery,
  patch: Partial<PerformanceQuery> = {},
): string {
  const next: PerformanceQuery = { ...current, ...patch };

  const switchingToPreset = "period" in patch;
  const custom = !switchingToPreset && usesCustomRange(next);

  const qs = new URLSearchParams();
  if (custom) {
    qs.set("dateFrom", next.dateFrom);
    qs.set("dateTo", next.dateTo);
  } else if (next.period !== "month") {
    qs.set("period", next.period);
  }
  if (next.sortBy !== DEFAULT_PERFORMANCE_SORT) qs.set("sortBy", next.sortBy);
  if (next.order !== DEFAULT_PERFORMANCE_ORDER) qs.set("order", next.order);

  const query = qs.toString();
  return query ? `${PERFORMANCE_PATHNAME}?${query}` : PERFORMANCE_PATHNAME;
}

/**
 * Tautan kepala kolom: klik kolom yang sedang aktif MEMBALIK arahnya, klik kolom lain
 * memulai dari `desc` — kecuali nama, yang wajar dibaca A→Z lebih dulu.
 */
export function buildSortHref(
  current: PerformanceQuery,
  key: PerformanceSortKey,
): string {
  const order: PerformanceOrder =
    current.sortBy === key
      ? current.order === "desc"
        ? "asc"
        : "desc"
      : key === "salesName"
        ? "asc"
        : "desc";
  return buildPerformanceHref(current, { sortBy: key, order });
}

/** Rincian satu sales — periodenya IKUT supaya angka di dua halaman menjawab rentang yang sama. */
export function performanceDetailHref(
  userId: string,
  query: PerformanceQuery,
): string {
  const qs = new URLSearchParams();
  if (usesCustomRange(query)) {
    qs.set("dateFrom", query.dateFrom);
    qs.set("dateTo", query.dateTo);
  } else if (query.period !== "month") {
    qs.set("period", query.period);
  }
  const s = qs.toString();
  return s
    ? `${PERFORMANCE_PATHNAME}/${userId}?${s}`
    : `${PERFORMANCE_PATHNAME}/${userId}`;
}

/** Penentu munculnya "Setel ulang" — periode baku + urutan baku. */
export function hasNonDefaultPerformanceQuery(query: PerformanceQuery): boolean {
  return (
    usesCustomRange(query) ||
    query.period !== "month" ||
    query.sortBy !== DEFAULT_PERFORMANCE_SORT ||
    query.order !== DEFAULT_PERFORMANCE_ORDER
  );
}
