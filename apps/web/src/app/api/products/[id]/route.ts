import {
  apiConflict,
  apiNoContent,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
} from "@/shared/api/response";
import { deleteProduct, findCategory, findProduct, skuTaken, updateProduct } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";
import type { Product } from "@anekasnack/types";

// KLASTER MOCK. Meniru §4.4: GET detail + PUT update + DELETE soft-delete.
// `params` = Promise (Next 16).

/**
 * `GET /products/{id}` BELUM ADA di backend (lihat DEV_TASKS — permintaan modul master).
 * Disediakan di sini supaya halaman detail bisa dibangun lebih dulu; `capabilities.detail`
 * yang menahan tautannya saat `API_BASE_URL` sudah terisi.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  const product = findProduct(id);
  if (!product) return apiNotFound("Produk tidak ditemukan", req);
  return apiSuccess(product, req);
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  const patch = (await req.json().catch(() => ({}))) as Partial<Product>;
  if (!findProduct(id)) return apiNotFound("Produk tidak ditemukan", req);

  const errors: Record<string, string> = {};
  if (patch.name !== undefined && !patch.name.trim()) errors.name = "Nama produk wajib diisi.";
  if (patch.categoryId !== undefined && !findCategory(patch.categoryId)) {
    errors.categoryId = "Kategori tidak ditemukan.";
  }
  if (patch.basePrice !== undefined && patch.basePrice < 0) {
    errors.basePrice = "Harga dasar tidak boleh negatif.";
  }
  if (Object.keys(errors).length) return apiValidationFailed("Validation failed", errors, req);

  // Backend melewati cek duplikat bila SKU tidak berubah — ditiru agar simpan-ulang
  // tanpa mengubah kode tidak menabrak dirinya sendiri.
  if (patch.sku && skuTaken(patch.sku, id)) {
    return apiConflict(`Produk dengan SKU '${patch.sku}' sudah ada`, req);
  }

  const updated = updateProduct(id, {
    ...patch,
    ...(patch.categoryId ? { categoryName: findCategory(patch.categoryId)?.name } : {}),
  });
  if (!updated) return apiNotFound("Produk tidak ditemukan", req);
  return apiSuccess(updated, req);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  const ok = deleteProduct(id);
  if (!ok) return apiNotFound("Produk tidak ditemukan", req);
  return apiNoContent(req);
}
