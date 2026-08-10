/** Permukaan publik fitur Kategori (§4.3). */

export { listCategoriesView } from "./api/views";

export {
  CATEGORIES_PAGE_SIZE,
  EMPTY_CATEGORY_QUERY,
  buildCategoriesHref,
  buildCategoryPanelHref,
  parseCategoryPanel,
  parseCategoryQuery,
  type CategoryPanel,
  type CategoryQuery,
} from "./params";

export {
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
  type ActionResult,
} from "./actions";

export { CategoriesView, type CategoriesPermissions } from "./components/categories-view";
export { CategoriesSkeleton } from "./components/categories-skeleton";

export type { CategoryFormValues } from "./types";
