import "server-only";
import type { ProductForecast } from "@anekasnack/types";
import { productForecastListSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import type { ForecastPeriod } from "../params";

/**
 * Read model layar Forecast (§14.4). Mengembalikan `ApiResult<T>` (bukan `T | null`) agar
 * layar bisa membedakan "sesi habis" dari "server rusak" — alasan lengkapnya di
 * `server-client.ts`.
 *
 * Layar ini BACA-SAJA: tidak ada `actions.ts` di fitur ini, dan itu disengaja.
 */

/**
 * Seluruh forecast produk untuk satu jendela waktu.
 *
 * Dua hal yang mudah keliru dan sudah pernah memakan korban di layar lain:
 *
 * 1. **Balasannya `List` polos, BUKAN `PageResponse`** — mengikuti bentuk
 *    `/stock/balances/low-stock` untuk daftar seukuran katalog. Jangan bungkus
 *    `pageResponseSchema`, dan jangan paksakan paginasi di layar.
 * 2. **Namanya `period`, bukan `days`** — `?days=` milik `/invoices/summary`. Spring
 *    mengabaikan query param yang tak terdaftar TANPA error, jadi salah nama akan bekerja
 *    di mode mock lalu mati diam-diam di backend nyata (jebakan yang sama pernah kena
 *    `GET /outlets` dan `GET /routes`).
 *
 * Fitur Produk punya `getProductForecastView` yang memanggil endpoint yang sama untuk satu
 * produk. Sengaja TIDAK dipakai ulang: `features/*` dilarang saling impor, dan menurunkan
 * satu pemanggilan `serverApiGet` ke `shared/` hanya demi ini akan membuat lapisan bawah
 * tahu bentuk layar di atasnya.
 */
export async function listProductForecastsView(
  period: ForecastPeriod,
): Promise<ApiResult<ProductForecast[]>> {
  return serverApiGet<ProductForecast[]>(
    `/api/forecast/products?period=${period}`,
    productForecastListSchema,
  );
}
