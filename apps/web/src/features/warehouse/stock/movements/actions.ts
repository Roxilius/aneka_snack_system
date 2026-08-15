"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, StockMovement } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { searchProductsView } from "./api/views";
import { toSubmitValues } from "./form";
import type { MovementFormValues } from "./types";

export type ActionResult =
  | { ok: true; movement?: StockMovement }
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
 * Catat mutasi manual.
 *
 * Saldo yang ikut berubah dipajang di layar LAIN, jadi keduanya di-revalidasi bersama —
 * termasuk dashboard gudang, yang memajang nilai persediaan dan cacah mutasi hari ini.
 * Tanpa itu, staf yang baru menulis-off 12 pcs kembali ke dashboard dan membaca angka
 * lama, lalu mencatatnya dua kali.
 *
 * `/owner/trips` ikut karena mutasi dari/ke lokasi van itulah yang mengosongkan van dan
 * membuka jalan tutup trip (TECH_DEBT T-17).
 */
export async function createMovementAction(
  values: MovementFormValues,
  timeZone: string,
): Promise<ActionResult> {
  const res = await serverApiSend<StockMovement>(
    "/api/stock/movements",
    "POST",
    toSubmitValues(values, timeZone),
  );
  if (!res.success) return failureOf(res);

  revalidatePath("/warehouse/stock/movements");
  revalidatePath("/warehouse/stock/balances");
  revalidatePath("/warehouse/dashboard");
  revalidatePath("/owner/trips");
  return { ok: true, movement: res.data ?? undefined };
}

/** Pemasok `fetcher` combobox produk — mencari DI SERVER (`shared/ui/combobox`). */
export async function searchProductsAction(search: string): Promise<ComboboxPage> {
  const res = await searchProductsView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((p) => ({ value: p.id, label: p.name, hint: p.sku })),
    total: res.data.metadata.totalElements,
  };
}
