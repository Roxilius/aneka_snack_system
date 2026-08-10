/** Permukaan publik fitur Produk. Apa pun di luar daftar ini adalah detail internal. */

// Read model (dipanggil dari Server Component)
export {
  getProductForecastView,
  getProductView,
  getCategoryView,
  listProductBalancesView,
  listProductBatchesView,
  listProductMovementsView,
  listProductPriceCodesView,
  listProductsView,
  getProductStockSummaryView,
} from "./api/views";

// State URL (dipakai page & komponen klien)
export {
  EMPTY_PRODUCT_QUERY,
  PRODUCTS_PAGE_SIZE,
  buildPanelHref,
  buildProductsHref,
  parseProductPanel,
  parseProductQuery,
  type ProductPanel,
  type ProductQuery,
  type ProductStatusFilter,
} from "./params";

// Mutasi
export {
  createProductAction,
  deleteProductAction,
  searchCategoriesAction,
  setProductActiveAction,
  updateProductAction,
  type ActionResult,
} from "./actions";

// Komponen layar
export { ProductsView, type ProductsPermissions } from "./components/products-view";
export { ProductsSkeleton } from "./components/products-skeleton";
export { ProductDetailHeader } from "./components/detail/product-detail-header";
export { ProductKpiRow } from "./components/detail/product-kpi-row";
export { ProductStockCard } from "./components/detail/stock-card";
export { ProductPricesCard } from "./components/detail/prices-card";
export { ProductMovementsCard } from "./components/detail/movements-card";
export { ProductBatchesCard } from "./components/detail/batches-card";
export { ProductForecastBanner } from "./components/detail/forecast-banner";
export { DetailCardSkeleton, SummarySkeleton } from "./components/detail/detail-skeletons";

export type { ProductFormValues } from "./types";
