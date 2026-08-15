/** Permukaan publik fitur Trip GUDANG (§6.1). Apa pun di luar daftar ini = detail internal. */

export {
  countTripsToLoadView,
  getTripView,
  listStockAtLocationView,
  listTripsView,
  listVanLoadingsView,
  listWarehouseLocationsView,
  searchProductsView,
} from "./api/views";

export { createVanLoadingAction, searchProductsAction, type ActionResult } from "./actions";

export {
  PACKAGE_TYPE_LABEL,
  exceedingProducts,
  labelPrefixFor,
  nextPackageLabel,
  packingTotals,
  toSubmitItems,
  validatePackingDraft,
  vanStockRows,
  type PackingTotals,
  type VanStockRow,
} from "./packing";

export { WarehouseTripsView } from "./components/warehouse-trips-view";
export { WarehouseTripsSkeleton } from "./components/warehouse-trips-skeleton";
export { PackingListEditor } from "./components/packing-list-editor";
export { VanContentsCard } from "./components/van-contents-card";

export type { PackingDraftRow, PackingSubmitItem } from "./types";
