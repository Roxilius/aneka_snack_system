/** Permukaan publik fitur Outlet (§4.5). Apa pun di luar daftar ini = detail internal. */

export {
  countPendingOutletsView,
  getOutletReceivableView,
  getOutletSalesSummaryView,
  getOutletView,
  getPriceCodeView,
  getProvinceView,
  listOutletActivitiesView,
  listOutletInvoicesView,
  listOutletRoutesView,
  listOutletsView,
} from "./api/views";

export {
  EMPTY_OUTLET_QUERY,
  OUTLETS_PAGE_SIZE,
  buildOutletPanelHref,
  buildOutletsHref,
  parseOutletPanel,
  parseOutletQuery,
  statusParam,
  type OutletPanel,
  type OutletQuery,
  type OutletStatusFilter,
} from "./params";

export {
  approveOutletAction,
  createOutletAction,
  deleteOutletAction,
  searchProvincesAction,
  updateOutletAction,
  type ActionResult,
} from "./actions";

export { OutletsView, type OutletsPermissions } from "./components/outlets-view";
export { OutletsSkeleton } from "./components/outlets-skeleton";

// Halaman detail `/owner/outlets/{id}`.
export { OutletDetailHeader } from "./components/detail/outlet-detail-header";
export {
  OutletDetailActions,
  type OutletDetailPermissions,
} from "./components/detail/outlet-detail-actions";
export { OutletKpiRow } from "./components/detail/outlet-kpi-row";
export { OutletInfoCard } from "./components/detail/outlet-info-card";
export { OutletPriceCard } from "./components/detail/outlet-price-card";
export { OutletInvoicesCard } from "./components/detail/outlet-invoices-card";
export { OutletActivitiesCard } from "./components/detail/outlet-activities-card";
export { OutletCardSkeleton, OutletKpiSkeleton } from "./components/detail/detail-skeletons";
export { outletDetailHref } from "./params";

export type { OutletFormValues } from "./types";
