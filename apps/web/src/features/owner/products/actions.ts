"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, Product } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { searchCategoriesView } from "./api/views";
import { toSubmitValues } from "./form";
import type { ProductFormValues } from "./types";

/**
 * Hasil Server Action.
 *
 * `fieldErrors` bukan hiasan: backend membalas 400 dengan peta field→pesan, dan tanpa
 * meneruskannya, "Nama produk maksimal 200 karakter" muncul sebagai satu banner di atas
 * form berisi tujuh isian — pengguna harus menebak isian mana yang dimaksud. Jalur ini
 * pula alasan `serverApiSend` sengaja mengembalikan envelope penuh, bukan `ApiResult`.
 */
export type ActionResult =
  | { ok: true; product?: Product }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return { ok: false, error: messageFor(res), fieldErrors: fieldErrorsOf(res) };
}

function revalidate(id?: string): void {
  revalidatePath("/owner/products");
  if (id) revalidatePath(`/owner/products/${id}`);
}

export async function createProductAction(values: ProductFormValues): Promise<ActionResult> {
  const res = await serverApiSend<Product>("/api/products", "POST", toSubmitValues(values));
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true, product: res.data ?? undefined };
}

export async function updateProductAction(
  id: string,
  values: ProductFormValues,
): Promise<ActionResult> {
  const res = await serverApiSend<Product>(`/api/products/${id}`, "PUT", toSubmitValues(values));
  if (!res.success) return failureOf(res);
  revalidate(id);
  return { ok: true, product: res.data ?? undefined };
}

export async function deleteProductAction(id: string): Promise<ActionResult> {
  const res = await serverApiSend<null>(`/api/products/${id}`, "DELETE");
  if (!res.success) return failureOf(res);
  revalidate(id);
  return { ok: true };
}

/**
 * Nonaktifkan / aktifkan produk — jalan keluar dari dialog hapus bagi owner yang hanya
 * ingin menghentikan penjualan sementara, tanpa membakar kode SKU-nya selamanya (§4.4).
 *
 * PATCH ke endpoint status tersendiri, BUKAN PUT seluruh produk: mengirim seluruh body
 * untuk aksi satu klik membuka peluang menimpa harga atau ambang stok dengan nilai basi
 * yang kebetulan masih ada di layar.
 */
export async function setProductActiveAction(id: string, isActive: boolean): Promise<ActionResult> {
  const res = await serverApiSend<Product>(`/api/products/${id}/status`, "PATCH", { isActive });
  if (!res.success) return failureOf(res);
  revalidate(id);
  return { ok: true, product: res.data ?? undefined };
}

/**
 * Pemasok `fetcher` combobox kategori.
 *
 * Dulu layar ini menarik SELURUH kategori (`size=200`) sekali di server lalu menyaring
 * di browser. Itu berhenti masuk akal begitu dropdown-nya jadi mekanisme bersama:
 * outlet dan produk memakai komponen yang sama, dan yang satu tak mungkin ditarik
 * seluruhnya. Sekarang keduanya mencari di server, jadi tak ada dua jenis dropdown yang
 * tampak sama tapi bekerja beda.
 *
 * Daftar kosong saat gagal — dropdown yang tak bisa memuat sudah cukup jelas lewat
 * keadaan kosongnya, dan melempar di tengah ketikan akan menjatuhkan seluruh panel.
 */
export async function searchCategoriesAction(search: string): Promise<ComboboxPage> {
  const res = await searchCategoriesView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((c) => ({ value: c.id, label: c.name, hint: c.skuPrefix })),
    total: res.data.metadata.totalElements,
  };
}
