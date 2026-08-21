/** Permukaan publik fitur Cargo GUDANG (§6.2). */

export {
  CARGO_PAGE_SIZE,
  findPendingTopupView,
  getCargoShipmentView,
  listCargoView,
  listRunningTripsView,
  listWarehouseLocationsView,
} from "./api/views";

export { PRODUCT_NAME_LOOKUP_LIMIT, resolveProductNamesView } from "./api/products";

export { createCargoAction, searchProductsAction, type ActionResult } from "./actions";

export {
  EMPTY_CARGO_QUERY,
  buildCargoHref,
  buildCargoPanelHref,
  hasActiveFilter,
  parseCargoQuery,
  type CargoQuery,
} from "./params";

export {
  STATUS_LABEL,
  productIdsOf,
  sortReceivedForDisplay,
  summarizeReceipt,
  type CargoReceiptState,
  type CargoReceiptSummary,
} from "./selectors";

export {
  effectiveTotalWeight,
  emptyCargoForm,
  rowsFromTopup,
  toSubmitValues,
  validateCargoForm,
} from "./form";

export { CargoView } from "./components/cargo-view";
export { CargoDetail } from "./components/cargo-detail";
export { CargoDetailSkeleton, CargoSkeleton } from "./components/cargo-skeleton";

export type { CargoDraftRow, CargoFormValues } from "./types";
