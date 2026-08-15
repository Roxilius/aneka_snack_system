/**
 * State URL layar Forecast (§14.4 `?period=`). MURNI — tanpa `server-only`.
 *
 * Sengaja terpisah dari `api/views.ts`: pemilih periode & filter urgency adalah komponen
 * KLIEN, dan mengimpor konstanta dari `views.ts` akan ikut menarik `server-client.ts`
 * (server-only) ke bundel browser — kegagalan build, bukan sekadar kerapian. Alasan yang
 * sama sudah ditulis di `features/owner/dashboard/periods.ts` dan `owner/products/params.ts`.
 */

/** Jendela yang didukung backend (`ForecastController.ALLOWED_PERIODS`). */
export const FORECAST_PERIODS = [30, 60, 90] as const;

export type ForecastPeriod = (typeof FORECAST_PERIODS)[number];

export const DEFAULT_FORECAST_PERIOD: ForecastPeriod = 30;

export const PERIOD_LABEL: Record<ForecastPeriod, string> = {
  30: "30 hari",
  60: "60 hari",
  90: "90 hari",
};

/**
 * Filter urgency — disaring di KLIEN, bukan dikirim ke server.
 *
 * Endpoint-nya membalas List polos seukuran katalog (tanpa paginasi), jadi seluruh
 * barisnya memang sudah ada di tangan; menambah round-trip untuk menyaring 9 baris hanya
 * membuat layar berkedip. `"none"` = baris tanpa `reorderSuggestion`, dan ia punya tabnya
 * sendiri supaya bisa DICARI — bukan cuma tersisa saat filter lain aktif.
 */
export const URGENCY_FILTERS = ["all", "HIGH", "MEDIUM", "LOW", "none"] as const;

export type UrgencyFilter = (typeof URGENCY_FILTERS)[number];

export const URGENCY_FILTER_LABEL: Record<UrgencyFilter, string> = {
  all: "Semua",
  HIGH: "Mendesak",
  MEDIUM: "Segera",
  LOW: "Aman",
  none: "Tanpa saran",
};

export interface ForecastQuery {
  period: ForecastPeriod;
  urgency: UrgencyFilter;
}

export const EMPTY_FORECAST_QUERY: ForecastQuery = {
  period: DEFAULT_FORECAST_PERIOD,
  urgency: "all",
};

/** Nilai searchParams Next bisa berupa array bila kuncinya muncul dua kali di URL. */
type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

/**
 * `period` tak dikenal DIJATUHKAN ke 30 — jangan menolak.
 *
 * Backend memutuskannya begitu (`ForecastController`: nilai di luar {30,60,90} jatuh ke
 * 30, bukan 400), dan layar wajib menghormatinya. Menambahkan validasi sendiri yang
 * menolak akan membuat `?period=45` gagal total di layar padahal endpoint-nya membalas
 * 200 berisi data 30 hari — beda perilaku yang tidak dijelaskan apa pun ke pengguna.
 */
function parsePeriod(raw: RawParam): ForecastPeriod {
  const value = Number.parseInt(firstOf(raw), 10);
  return FORECAST_PERIODS.includes(value as ForecastPeriod)
    ? (value as ForecastPeriod)
    : DEFAULT_FORECAST_PERIOD;
}

function parseUrgency(raw: RawParam): UrgencyFilter {
  const value = firstOf(raw);
  return URGENCY_FILTERS.includes(value as UrgencyFilter) ? (value as UrgencyFilter) : "all";
}

export function parseForecastQuery(sp: Record<string, RawParam>): ForecastQuery {
  return { period: parsePeriod(sp.period), urgency: parseUrgency(sp.urgency) };
}

/**
 * Rakit URL layar dari query + perubahan.
 *
 * Nilai BAKU tidak ditulis ke URL (pola `buildProductsHref`): hanya penyaringan yang perlu
 * disebut, sehingga `/owner/forecast` polos dan `?period=30&urgency=all` adalah halaman
 * yang sama — dan tautan yang dikirim ke staf tidak memajang parameter yang tak berarti.
 */
export function buildForecastHref(
  current: ForecastQuery,
  patch: Partial<ForecastQuery>,
  pathname = "/owner/forecast",
): string {
  const next: ForecastQuery = { ...current, ...patch };

  const qs = new URLSearchParams();
  if (next.period !== EMPTY_FORECAST_QUERY.period) qs.set("period", String(next.period));
  if (next.urgency !== EMPTY_FORECAST_QUERY.urgency) qs.set("urgency", next.urgency);

  const query = qs.toString();
  return query ? `${pathname}?${query}` : pathname;
}
