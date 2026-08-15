import "server-only";
import type { PageResponse, Product } from "@anekasnack/types";
import { pageResponseSchema, productSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";

/**
 * Pemilih produk untuk packing list kiriman cargo.
 *
 * Berkas TERSENDIRI, bukan disatukan ke `views.ts`: `features/*` dilarang saling impor,
 * jadi layar cargo tidak bisa meminjam pemilih produk milik `warehouse/trips`. Ini
 * duplikasi yang disengaja dan sadar — alternatifnya menurunkan pemilih produk ke
 * `shared/`, dan itu hanya benar bila bentuknya sudah terbukti sama di lebih dari dua
 * tempat.
 */
export async function searchProductsView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<Product>>> {
  const sp = new URLSearchParams({ page: "0", size: String(size), isActive: "true", sort: "name,asc" });
  if (search) sp.set("search", search);
  return serverApiGet<PageResponse<Product>>(
    `/api/products?${sp.toString()}`,
    pageResponseSchema(productSchema),
  );
}
