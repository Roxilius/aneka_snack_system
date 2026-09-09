/** Permukaan publik fitur Trip (§6.1). Apa pun di luar daftar ini = detail internal. */

export {
  getTripView,
  getTripMonitorView,
  listTripCargoView,
  listTripExpensesView,
  getActivityView,
  listActivityFocView,
  listActivityInvoicesView,
  listActivityBalanceView,
  listActivityQuotationsView,
  listActivityReceiptsView,
  listTripActivitiesView,
  listTripTitipsView,
  listTripsView,
  listVanLoadingsView,
  listVanLocationsView,
  listVanStockView,
  searchSalesUsersView,
} from "./api/views";

export {
  EMPTY_TRIP_QUERY,
  TRIPS_PAGE_SIZE,
  buildTripPanelHref,
  buildTripsHref,
  parseTripPanel,
  parseTripQuery,
  statusParam,
  tripDetailHref,
  tripMonitorHref,
  vanLoadingHref,
  type TripPanel,
  type TripQuery,
  type TripStatusFilter,
} from "./params";

export {
  ACTIVITY_SERVICE_LABEL,
  ACTIVITY_STATUS_LABEL,
  EXPENSE_CATEGORY_LABEL,
  expenseBreakdown,
  remainingTitipQty,
  salesNotRecordedYet,
  activityDurationMinutes,
  MONITOR_DOCUMENT_AMOUNT_LABEL,
  MONITOR_DOCUMENT_LABEL,
  monitorMapPoints,
  monitorPositionState,
  salesMapPoint,
  sortMonitorActivitiesByNewest,
  sortMonitorDocumentsByNewest,
  unmappedOutletCount,
  type MonitorMapPoint,
  type MonitorPositionState,
  activitiesNewestFirst,
  summarizeActivities,
  type ActivitySummary,
} from "./selectors";

export {
  closeTripAction,
  createTripAction,
  loadTripSummaryAction,
  searchRoutesAction,
  searchSalesUsersAction,
  type ActionResult,
} from "./actions";

export { TripsView, type TripsPermissions } from "./components/trips-view";
export {
  TripCardSkeleton,
  TripDetailSkeleton,
  TripKpiSkeleton,
  TripsSkeleton,
} from "./components/trips-skeleton";

// Halaman detail `/owner/trips/{id}`.
export { TripDetailHeader } from "./components/detail/trip-detail-header";
export {
  TripDetailActions,
  type TripDetailPermissions,
} from "./components/detail/trip-detail-actions";
export { TripKpiRow } from "./components/detail/trip-kpi-row";
export { TripExpenseCard } from "./components/detail/trip-expense-card";
export { TripTitipCard } from "./components/detail/trip-titip-card";
export { TripActivityCard } from "./components/detail/trip-activity-card";
export { ActivityListView } from "./components/activities/activity-list-view";
export { ActivityDetailView } from "./components/activities/activity-detail-view";
// Empat kartu dokumen kunjungan, berurutan sesuai alurnya: barang keluar → ditagih →
// dibayar → sebagian diberikan gratis. Halaman merakit keempatnya sebagai slot
// ber-Suspense sendiri-sendiri.
export { ActivityQuotationCard } from "./components/activities/activity-quotation-card";
export { ActivityBalanceCard } from "./components/activities/activity-balance-card";
export { ActivityInvoiceCard } from "./components/activities/activity-invoice-card";
export { ActivityReceiptCard } from "./components/activities/activity-receipt-card";
export { ActivityFocCard } from "./components/activities/activity-foc-card";
export { TripCargoCard } from "./components/detail/trip-cargo-card";
// Pemantauan trip berjalan `/owner/trips/{id}/live-monitor` (UC-O-18b). Hanya komposernya
// yang diekspor: peta, kartu, dan kedua feed dirakit DI DALAMNYA dari satu bundel yang
// sama, dan mengekspornya satu per satu mengundang halaman lain memajang salah satunya
// dari potret waktu yang berbeda.
export { LiveMonitorView } from "./components/live-monitor/live-monitor-view";
export { TripVanCard } from "./components/detail/trip-van-card";

export type { CloseTripFormValues, TripFormValues } from "./types";
