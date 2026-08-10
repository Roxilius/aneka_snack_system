import "server-only";
import type { PageResponse, PriceCode, Product } from "@anekasnack/types";
import { pageResponseSchema, priceCodeSchema, productSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { PRICE_CODES_PAGE_SIZE, type PriceCodeQuery } from "../params";

/**
 * Read model layar Harga Outlet (§4.6). Setiap fungsi mengembalikan `ApiResult<T>`
 * (bukan `T | null`) agar layar bisa membedakan "sesi habis" dari "server rusak" —
 * lihat komentar panjang di `server-client.ts`.
 */

const qs = (params: Record<string, string | number | boolean | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export async function listPriceCodesView(
  query: PriceCodeQuery,
): Promise<ApiResult<PageResponse<PriceCode>>> {
  const path = `/api/price-codes${qs({
    page: query.page,
    size: PRICE_CODES_PAGE_SIZE,
    search: query.search || undefined,
    sort: "code,asc",
  })}`;
  return serverApiGet<PageResponse<PriceCode>>(path, pageResponseSchema(priceCodeSchema));
}

/** Detail + SELURUH isinya — satu-satunya sumber halaman `/owner/pricing/{id}`. */
export async function getPriceCodeView(id: string): Promise<ApiResult<PriceCode>> {
  return serverApiGet<PriceCode>(`/api/price-codes/${id}`, priceCodeSchema);
}

/**
 * Seluruh produk AKTIF, untuk tabel harga di halaman detail.
 *
 * `size=200` sekali jalan, bukan berhalaman: halaman ini menyunting sebagai satu draf
 * dan menyimpannya sekali — daftar yang terpotong berarti Simpan akan MENGHAPUS harga
 * produk yang kebetulan ada di halaman lain (endpoint-nya replace penuh).
 *
 * Produk nonaktif tidak ikut: ia tak bisa dijual, jadi memberinya harga khusus hanya
 * memanjangkan tabel dengan baris yang tidak berarti apa-apa.
 */
export async function listActiveProductsView(): Promise<ApiResult<Product[]>> {
  const res = await serverApiGet<PageResponse<Product>>(
    `/api/products${qs({ page: 0, size: 200, isActive: true, sort: "name,asc" })}`,
    pageResponseSchema(productSchema),
  );
  return res.ok ? { ok: true, data: res.data.content } : res;
}
