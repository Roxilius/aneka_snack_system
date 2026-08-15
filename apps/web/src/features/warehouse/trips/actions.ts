"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, VanLoading } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { searchProductsView } from "./api/views";
import { toSubmitItems } from "./packing";
import type { PackingDraftRow } from "./types";

export type ActionResult =
  | { ok: true; loading?: VanLoading }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string> };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return {
    ok: false,
    error: messageFor(res),
    code: errorCodeOf(res),
    fieldErrors: fieldErrorsOf(res),
  };
}

/**
 * Muat van — SATU permintaan untuk seluruh packing list.
 *
 * Bukan satu permintaan per baris: dokumen muat van adalah satu kesatuan, dan
 * pengiriman per baris membuat kegagalan di tengah meninggalkan van terisi separuh
 * tanpa dokumen yang menjelaskannya. Backend menjalankan seluruh mutasinya dalam SATU
 * transaksi, dan bentuk permintaan di sini mengikuti jaminan itu.
 *
 * Efek sampingnya dua: stok berpindah gudang → van (movement AGREGAT per produk), dan
 * trip naik sendiri ke `IN_PROGRESS`. Karena itu daftar trip di kedua peran ikut
 * di-revalidasi.
 */
export async function createVanLoadingAction(
  tripId: string,
  sourceLocationId: string,
  rows: PackingDraftRow[],
  timeZone: string,
): Promise<ActionResult> {
  const res = await serverApiSend<VanLoading>(`/api/trips/${tripId}/van-loadings`, "POST", {
    sourceLocationId,
    items: toSubmitItems(rows),
    createdTz: timeZone,
  });
  if (!res.success) return failureOf(res);

  revalidatePath("/warehouse/trips");
  revalidatePath(`/warehouse/trips/${tripId}/van-loadings`);
  revalidatePath("/owner/trips");
  revalidatePath(`/owner/trips/${tripId}`);
  // Saldo & mutasi gudang ikut berubah — keduanya punya layarnya sendiri.
  revalidatePath("/warehouse/stock/balances");
  revalidatePath("/warehouse/stock/movements");
  return { ok: true, loading: res.data ?? undefined };
}

/**
 * Pemasok `fetcher` combobox produk pada penyusun packing list.
 *
 * SKU ikut sebagai keterangan: gudang menyebut barang lewat SKU-nya di rak, dan dua
 * produk yang namanya hanya berbeda ukuran ("Sanjai 250g" vs "Sanjai Besar") paling
 * sering tertukar justru di sini.
 */
export async function searchProductsAction(search: string): Promise<ComboboxPage> {
  const res = await searchProductsView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((p) => ({ value: p.id, label: p.name, hint: p.sku })),
    total: res.data.metadata.totalElements,
  };
}
