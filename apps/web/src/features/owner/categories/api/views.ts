import "server-only";
import type { Category, PageResponse } from "@anekasnack/types";
import { categorySchema, pageResponseSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { CATEGORIES_PAGE_SIZE, type CategoryQuery } from "../params";

/** Read model daftar kategori (§4.3). `GET /categories` terbuka untuk semua user login. */
export async function listCategoriesView(
  query: CategoryQuery,
): Promise<ApiResult<PageResponse<Category>>> {
  return serverApiGet<PageResponse<Category>>(
    `/api/categories?page=${query.page}&size=${CATEGORIES_PAGE_SIZE}&sort=name,asc`,
    pageResponseSchema(categorySchema),
  );
}
