"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, Category } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { toSubmitValues } from "./form";
import type { CategoryFormValues } from "./types";

/**
 * Hasil Server Action kategori.
 *
 * `code` ikut dibawa — bukan hanya pesan — karena dialog hapus perlu MEMBEDAKAN
 * "kategori masih dipakai produk" (`VALIDATION_FAILED`, bisa ditindak pengguna dengan
 * memindahkan produknya) dari kegagalan lain. Mencocokkan string pesan untuk itu akan
 * pecah begitu backend memperhalus kalimatnya.
 */
export type ActionResult =
  | { ok: true; category?: Category }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string> };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return {
    ok: false,
    error: messageFor(res),
    code: errorCodeOf(res),
    fieldErrors: fieldErrorsOf(res),
  };
}

function revalidate(): void {
  revalidatePath("/owner/categories");
  // Nama kategori menumpang di daftar produk (`categoryName`), dan dropdown kategori
  // pada panel produk membaca daftar yang sama — keduanya basi setelah perubahan ini.
  revalidatePath("/owner/products");
}

export async function createCategoryAction(values: CategoryFormValues): Promise<ActionResult> {
  const res = await serverApiSend<Category>("/api/categories", "POST", toSubmitValues(values));
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true, category: res.data ?? undefined };
}

export async function updateCategoryAction(
  id: string,
  values: CategoryFormValues,
): Promise<ActionResult> {
  const res = await serverApiSend<Category>(
    `/api/categories/${id}`,
    "PUT",
    toSubmitValues(values),
  );
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true, category: res.data ?? undefined };
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const res = await serverApiSend<null>(`/api/categories/${id}`, "DELETE");
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true };
}
