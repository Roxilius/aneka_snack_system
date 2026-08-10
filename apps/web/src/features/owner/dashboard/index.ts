export { DashboardView } from "./components/dashboard-view";
export { DashboardSkeleton } from "./components/dashboard-skeleton";
export { DashboardError } from "./components/dashboard-error";
export { PeriodTabs } from "./components/period-tabs";
export { getOwnerDashboardView } from "./api/views";

// Konstanta periode TIDAK ikut `./api/views` (server-only) — komponen klien memakainya,
// jadi sumbernya modul murni `./periods`. Lihat rasional di berkas itu.
export {
  DASHBOARD_PERIODS,
  PERIOD_LABEL,
  PERIOD_PREVIOUS_LABEL,
  parseDashboardPeriod,
  type DashboardPeriod,
} from "./periods";
