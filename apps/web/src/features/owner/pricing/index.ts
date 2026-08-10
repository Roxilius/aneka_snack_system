/** Permukaan publik fitur Harga Outlet (§4.6). Apa pun di luar daftar ini = detail internal. */

export {
  getPriceCodeView,
  listActiveProductsView,
  listPriceCodesView,
} from "./api/views";

export {
  EMPTY_PRICE_CODE_QUERY,
  PRICE_CODES_PAGE_SIZE,
  buildPricingHref,
  buildPricingPanelHref,
  parsePriceCodeQuery,
  parsePricingPanel,
  priceCodeDetailHref,
  type PriceCodeQuery,
  type PricingPanel,
} from "./params";

export {
  createPriceCodeAction,
  deletePriceCodeAction,
  savePriceCodeItemsAction,
  updatePriceCodeAction,
  type ActionResult,
} from "./actions";

export { PricingView, type PricingPermissions } from "./components/pricing-view";
export { PriceCodeDetailSkeleton, PricingSkeleton } from "./components/pricing-skeleton";
export { PriceCodeDetailHeader } from "./components/detail/price-code-detail-header";
export { PriceEditor } from "./components/detail/price-editor";

export type { PriceCodeFormValues } from "./types";
