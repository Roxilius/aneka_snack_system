/**
 * Permukaan publik fitur Performance per Sales (UC-O-23).
 *
 * Yang diekspor hanya yang dipakai lapisan `app`: parser URL, dua read model, dan
 * komponen tingkat layar.
 */
export {
  parsePerformanceQuery,
  buildPerformanceHref,
  performanceDetailHref,
  PERFORMANCE_PATHNAME,
  type PerformanceQuery,
  type PerformancePeriod,
  type PerformanceSortKey,
} from "./params";

export {
  listSalesPerformanceView,
  getSalesPerformanceDetailView,
} from "./api/views";

export { PerformanceView } from "./components/performance-view";
export { PerformanceDetailView } from "./components/performance-detail-view";
export {
  PerformanceSkeleton,
  PerformanceDetailSkeleton,
} from "./components/performance-skeleton";

/**
 * Yang SENGAJA tidak diekspor:
 *
 * - `selectors.ts` — turunan tampilan (`topSalesBars`, `durationLabel`,
 *   `needsExpenseNotice`, peta label). Ia dipakai komponen di dalam fitur ini; membukanya
 *   mengundang layar lain menghitung ulang hal yang sama dengan aturan yang sedikit
 *   berbeda.
 * - `PerformanceToolbar`, `PerformanceTable`, `PerformanceSummary`, `TopSalesChart` —
 *   potongan susunan layar, bukan permukaan. Susunannya diputuskan `PerformanceView`;
 *   merakit ulang dari luar berarti dua layar yang perlahan berbeda urutannya.
 * - Tidak ada `actions.ts` sama sekali: fitur ini BACA-SAJA. Penilaian tidak mengubah
 *   apa pun, dan ketiadaan Server Action di sini adalah bagian dari bentuknya.
 */
