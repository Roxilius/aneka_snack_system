import {
  apiConflict,
  apiCreated,
  apiForbidden,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
  pageOf,
} from "@/shared/api/response";
import {
  categoryNameTaken,
  categoryPrefixTaken,
  deriveSkuPrefix,
  insertCategory,
  listCategories,
} from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";
import type { Category } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §4.3: `GET /categories?search` (`category:read`, paginated)
 * + `POST /categories` (`category:create`).
 *
 * Keduanya dijaga izin sejak V003 §9.11. GET-nya dulu hanya menuntut sesi — satu-satunya
 * endpoint master data tanpa izin sama sekali — dan mutasinya menumpang `product:*`.
 */

/** Batas panjang kolom DDL `categories`. */
const MAX = { name: 100, skuPrefix: 5 } as const;

export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.CATEGORY_READ)) {
    return apiForbidden("Tidak punya izin melihat kategori", req);
  }
  const url = new URL(req.url);
  const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  let items = [...listCategories()].sort((a, b) => a.name.localeCompare(b.name));
  // Nama ATAU awalan SKU — sama dengan `CategoryRepository.search`.
  if (search) {
    items = items.filter(
      (c) =>
        c.name.toLowerCase().includes(search) || c.skuPrefix.toLowerCase().includes(search),
    );
  }
  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}

export async function POST(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.CATEGORY_CREATE)) {
    return apiForbidden("Tidak punya izin membuat kategori", req);
  }
  const body = (await req.json().catch(() => ({}))) as Partial<Category>;

  const errors: Record<string, string> = {};
  const name = body.name?.trim() ?? "";
  if (!name) errors.name = "Nama kategori wajib diisi.";
  else if (name.length > MAX.name) errors.name = `Maksimal ${MAX.name} karakter.`;

  const requestedPrefix = body.skuPrefix?.trim().toUpperCase() ?? "";
  if (requestedPrefix && !/^[A-Za-z0-9]+$/.test(requestedPrefix)) {
    errors.skuPrefix = "Awalan SKU hanya boleh huruf dan angka.";
  } else if (requestedPrefix.length > MAX.skuPrefix) {
    errors.skuPrefix = `Maksimal ${MAX.skuPrefix} karakter.`;
  }
  if (Object.keys(errors).length) return apiValidationFailed("Validation failed", errors, req);

  if (categoryNameTaken(name)) {
    return apiConflict(`Kategori dengan nama '${name}' sudah ada`, req);
  }
  // Kosong → diturunkan dari nama, sama seperti CategoryServiceImpl.
  const skuPrefix = requestedPrefix || deriveSkuPrefix(name);
  if (categoryPrefixTaken(skuPrefix)) {
    return apiConflict(`Awalan SKU '${skuPrefix}' sudah dipakai kategori lain`, req);
  }

  const created: Category = {
    id: crypto.randomUUID(),
    name,
    skuPrefix,
    description: body.description?.trim() || null,
  };
  return apiCreated(insertCategory(created), req);
}
