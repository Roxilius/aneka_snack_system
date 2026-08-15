import {
  apiBadRequest,
  apiConflict,
  apiForbidden,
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
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";
import type { Category } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §4.3: GET satuan (`category:read`) + PUT (`category:update`)
 * + DELETE soft-delete (`category:delete`) — keluarga izin sendiri sejak V003 §9.11.
 */

/**
 * Melabeli filter kategori. Toolbar hanya menyimpan `categoryId` di URL, sedangkan
 * dropdown-nya mencari di server — tanpa endpoint ini, filter yang sedang aktif hanya
 * bisa menampilkan UUID sampai pengguna membuka daftarnya.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.CATEGORY_READ)) {
    return apiForbidden("Tidak punya izin melihat kategori", req);
  }
  const { id } = await ctx.params;
  const category = findCategory(id);
  if (!category) return apiNotFound("Kategori tidak ditemukan", req);
  return apiSuccess(category, req);
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.CATEGORY_UPDATE)) {
    return apiForbidden("Tidak punya izin mengubah kategori", req);
  }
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
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.CATEGORY_DELETE)) {
    return apiForbidden("Tidak punya izin menghapus kategori", req);
  }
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
