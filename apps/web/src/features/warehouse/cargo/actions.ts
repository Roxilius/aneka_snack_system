"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, CargoShipment } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { searchProductsView } from "./api/products";
import type { CargoFormValues } from "./types";
import { toSubmitValues } from "./form";

export type ActionResult =
  | { ok: true; shipment?: CargoShipment }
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
 * Terbitkan kiriman cargo.
 *
 * Bila `topupRequestId` diisi, status permintaan top-up bergerak SENDIRI ke
 * `FULFILLED`/`PARTIALLY_FULFILLED` (UC-W-13 Alt-A) — itulah sebabnya tidak ada aksi
 * "Penuhi" tersendiri. Aksi yang mengubah status tanpa menerbitkan cargo hanya
 * melaporkan barang terkirim yang sebenarnya masih di gudang.
 *
 * Karena itu kotak masuk top-up ikut di-revalidasi meski bukan layar ini.
 */
export async function createCargoAction(
  values: CargoFormValues,
  timeZone: string,
): Promise<ActionResult> {
  const res = await serverApiSend<CargoShipment>(
    "/api/cargo/shipments",
    "POST",
    toSubmitValues(values, timeZone),
  );
  if (!res.success) return failureOf(res);

  revalidatePath("/warehouse/cargo");
  revalidatePath("/warehouse/topup-requests");
  revalidatePath("/warehouse/stock/balances");
  revalidatePath("/warehouse/stock/movements");
  if (values.tripId) revalidatePath(`/owner/trips/${values.tripId}`);
  return { ok: true, shipment: res.data ?? undefined };
}

/** Pemasok `fetcher` combobox produk pada packing list kiriman. */
export async function searchProductsAction(search: string): Promise<ComboboxPage> {
  const res = await searchProductsView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((p) => ({ value: p.id, label: p.name, hint: p.sku })),
    total: res.data.metadata.totalElements,
  };
}
