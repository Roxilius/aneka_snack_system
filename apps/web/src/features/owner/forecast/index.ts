/** Permukaan publik fitur Forecast. Apa pun di luar daftar ini adalah detail internal. */

// Read model (dipanggil dari Server Component)
export { listProductForecastsView } from "./api/views";

// State URL (dipakai page)
export {
  EMPTY_FORECAST_QUERY,
  FORECAST_PERIODS,
  buildForecastHref,
  parseForecastQuery,
  type ForecastPeriod,
  type ForecastQuery,
  type UrgencyFilter,
} from "./params";

// Komponen layar
export { ForecastView } from "./components/forecast-view";
export { ForecastSkeleton } from "./components/forecast-skeleton";

/*
 * TIDAK ada `actions.ts` di fitur ini, dan itu disengaja: layar Forecast BACA-SAJA.
 * Selectors (`toRows`/`sortRows`/`filterRows`/`summarize`) juga tidak diekspor — ia dipakai
 * `ForecastView` di dalam fitur, dan membukanya akan mengundang halaman merakit ulang
 * daftarnya sendiri dengan aturan urutan yang berbeda.
 */
