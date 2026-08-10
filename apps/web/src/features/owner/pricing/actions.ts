"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, PriceCode } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { toSubmitValues } from "./form";
import { priceCodeDetailHref } from "./params";
import type { PriceCodeFormValues } from "./types";

/**
 * Hasil Server Action price code.
 *
 * `code` ikut dibawa — bukan hanya pesan — karena dialog Hapus perlu MEMBEDAKAN
 * "masih dipakai outlet" (`VALIDATION_FAILED`, 400; owner harus memindahkan outletnya
 * dulu) dari kegagalan lain yang layak dicoba ulang. Mencocokkan string pesan untuk itu
 * akan pecah begitu backend memperhalus kalimatnya.
 */
export type ActionResult =
  | { ok: true; priceCode?: PriceCode }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string> };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return {
    ok: false,
    error: messageFor(res),
    code: errorCodeOf(res),
    fieldErrors: fieldErrorsOf(res),
  };
}

function revalidate(id?: string): void {
  revalidatePath("/owner/pricing");
  if (id) revalidatePath(priceCodeDetailHref(id));
  // Nama price code menumpang di daftar outlet dan di kartu "Harga per Price Code"
  // pada detail produk — keduanya basi setelah perubahan ini.
  revalidatePath("/owner/outlets");
  revalidatePath("/owner/products");
}

export async function createPriceCodeAction(
  values: PriceCodeFormValues,
): Promise<ActionResult> {
  const res = await serverApiSend<PriceCode>(
    "/api/price-codes",
    "POST",
    toSubmitValues(values),
  );
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true, priceCode: res.data ?? undefined };
}

export async function updatePriceCodeAction(
  id: string,
  values: PriceCodeFormValues,
): Promise<ActionResult> {
  const res = await serverApiSend<PriceCode>(
    `/api/price-codes/${id}`,
    "PUT",
    toSubmitValues(values),
  );
  if (!res.success) return failureOf(res);
  revalidate(id);
  return { ok: true, priceCode: res.data ?? undefined };
}

export async function deletePriceCodeAction(id: string): Promise<ActionResult> {
  const res = await serverApiSend<null>(`/api/price-codes/${id}`, "DELETE");
  if (!res.success) return failureOf(res);
  revalidate(id);
  return { ok: true };
}

/**
 * Simpan seluruh draf harga sekali jalan (`PUT /items`).
 *
 * Payload sudah disaring `toItemsPayload`: produk yang isiannya kosong TIDAK ikut, dan
 * karena endpoint ini mengganti seluruh isi, absennya berarti harga khususnya dihapus —
 * kembali ke harga dasar. Itu bukan efek samping, itu perilaku yang diminta layar.
 */
export async function savePriceCodeItemsAction(
  id: string,
  items: { productId: string; price: number }[],
): Promise<ActionResult> {
  const res = await serverApiSend<PriceCode>(`/api/price-codes/${id}/items`, "PUT", { items });
  if (!res.success) return failureOf(res);
  revalidate(id);
  return { ok: true, priceCode: res.data ?? undefined };
}
