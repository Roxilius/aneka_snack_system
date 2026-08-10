import {
  apiBadRequest,
  apiConflict,
  apiNoContent,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
} from "@/shared/api/response";
import {
  categoryInUse,
  categoryNameTaken,
  categoryPrefixTaken,
  deleteCategory,
  findCategory,
  updateCategoryRow,
} from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";
import type { Category } from "@anekasnack/types";

// KLASTER MOCK. Meniru §4.3: GET satuan + PUT update + DELETE soft-delete.

/**
 * Melabeli filter kategori. Toolbar hanya menyimpan `categoryId` di URL, sedangkan
 * dropdown-nya mencari di server — tanpa endpoint ini, filter yang sedang aktif hanya
 * bisa menampilkan UUID sampai pengguna membuka daftarnya.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  const category = findCategory(id);
  if (!category) return apiNotFound("Kategori tidak ditemukan", req);
  return apiSuccess(category, req);
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  if (!findCategory(id)) return apiNotFound("Kategori tidak ditemukan", req);

  const body = (await req.json().catch(() => ({}))) as Partial<Category>;
  const name = body.name?.trim() ?? "";
  if (!name) {
    return apiValidationFailed("Validation failed", { name: "Nama kategori wajib diisi." }, req);
  }
  if (categoryNameTaken(name, id)) {
    return apiConflict(`Kategori dengan nama '${name}' sudah ada`, req);
  }

  const prefix = body.skuPrefix?.trim().toUpperCase();
  if (prefix && categoryPrefixTaken(prefix, id)) {
    return apiConflict(`Awalan SKU '${prefix}' sudah dipakai kategori lain`, req);
  }

  const updated = updateCategoryRow(id, {
    name,
    ...(prefix ? { skuPrefix: prefix } : {}),
    description: body.description?.trim() || null,
  });
  if (!updated) return apiNotFound("Kategori tidak ditemukan", req);
  return apiSuccess(updated, req);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  if (!findCategory(id)) return apiNotFound("Kategori tidak ditemukan", req);

  // Guard yang sama dengan CategoryServiceImpl — 400, bukan 409: ini bukan bentrok
  // identitas, melainkan urutan kerja yang belum dipenuhi (pindahkan produknya dulu).
  if (categoryInUse(id)) {
    return apiBadRequest(
      "Kategori masih dipakai produk aktif, pindahkan produknya dulu",
      "VALIDATION_FAILED",
      req,
    );
  }

  deleteCategory(id);
  return apiNoContent(req);
}
