import "server-only";
import { z } from "zod";
import type { PageResponse, StockBalance, StockLocation } from "@anekasnack/types";
import {
  lowStockItemSchema,
  pageResponseSchema,
  stockBalanceSchema,
  stockLocationListSchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { BALANCES_PAGE_SIZE, type BalanceQuery } from "../params";

/**
 * Read model layar Saldo Stok (§5.3). LAYER PERMANEN, BACA-SAJA.
 *
 * Tidak ada Server Action di fitur ini: saldo tidak pernah diubah langsung — ia AKIBAT
 * dari batch produksi, muat van, penjualan, opname, dan mutasi manual. Menyediakan
 * tombol "ubah saldo" di sini akan menjadi jalur mutasi kedua yang melewati
 * `StockMovementService`, satu-satunya pintu perubahan saldo (DEV_TASKS, modul stock).
 *
 * **Tanpa route mock** — langsung ke backend (keputusan 13 Agu 2026).
 */

export interface LowStockItem {
  productId: string;
  name: string;
  qty: number;
  threshold: number;
}

const qs = (params: Record<string, string | number | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export async function listBalancesView(
  query: BalanceQuery,
): Promise<ApiResult<PageResponse<StockBalance>>> {
  const path = `/api/stock/balances${qs({
    page: query.page,
    size: BALANCES_PAGE_SIZE,
    locationId: query.locationId || undefined,
    condition: query.condition || undefined,
  })}`;
  return serverApiGet<PageResponse<StockBalance>>(path, pageResponseSchema(stockBalanceSchema));
}

/** SELURUH lokasi aktif — gudang, van, transit, dan tempat titip yang masih berisi. */
export async function listLocationsView(): Promise<ApiResult<StockLocation[]>> {
  return serverApiGet<StockLocation[]>(
    `/api/stock/locations${qs({ isActive: "true" })}`,
    stockLocationListSchema,
  );
}

/**
 * Produk di bawah ambang — daftar yang sama persis dengan kartu "Stok Menipis" di
 * dashboard gudang (§14.2 mendelegasikan ke jalur ini).
 *
 * Tanpa halaman: backend mengembalikan array polos, dan daftarnya memang pendek —
 * hanya produk yang bermasalah. Perhitungannya qty `GOOD` di lokasi WAREHOUSE saja
 * (§5.3), jadi barang yang menumpuk di van tidak menutupi gudang yang kosong.
 */
export async function listLowStockView(): Promise<ApiResult<LowStockItem[]>> {
  return serverApiGet<LowStockItem[]>(
    "/api/stock/balances/low-stock",
    z.array(lowStockItemSchema),
  );
}
