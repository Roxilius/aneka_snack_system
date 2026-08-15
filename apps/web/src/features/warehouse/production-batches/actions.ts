"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, ProductionBatch } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { searchProductsView } from "./api/views";
import { toSubmitValues } from "./form";
import type { BatchFormValues } from "./types";

export type ActionResult =
  | { ok: true; batch?: ProductionBatch }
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
 * Catat batch produksi.
 *
 * Backend menerbitkan movement `IN` ke gudang yang dipilih, jadi saldo, riwayat mutasi,
 * dan dashboard ikut berubah — ketiganya di-revalidasi bersama. Tanpa itu staf yang baru
 * mencatat 500 pcs kembali ke saldo stok dan membaca angka lama, lalu mencatatnya lagi.
 */
export async function createBatchAction(
  values: BatchFormValues,
  timeZone: string,
): Promise<ActionResult> {
  const res = await serverApiSend<ProductionBatch>(
    "/api/production-batches",
    "POST",
    toSubmitValues(values, timeZone),
  );
  if (!res.success) return failureOf(res);

  revalidatePath("/warehouse/production-batches");
  revalidatePath("/warehouse/stock/balances");
  revalidatePath("/warehouse/stock/movements");
  revalidatePath("/warehouse/dashboard");
  return { ok: true, batch: res.data ?? undefined };
}

/** Pemasok `fetcher` combobox produk — mencari DI SERVER. */
export async function searchProductsAction(search: string): Promise<ComboboxPage> {
  const res = await searchProductsView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((p) => ({ value: p.id, label: p.name, hint: p.sku })),
    total: res.data.metadata.totalElements,
  };
}
