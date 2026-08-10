import {
  apiConflict,
  apiCreated,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
  pageOf,
} from "@/shared/api/response";
import { findCategory, insertProduct, listProducts, nextSku, skuTaken } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";
import type { Product } from "@anekasnack/types";

// KLASTER MOCK. Meniru §4.4: GET list paginated + POST create (product:create).

/** Batas panjang kolom DDL (`products.sku` 50 / `name` 200 / `unit` 20). */
const MAX = { sku: 50, name: 200, unit: 20 } as const;

export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const url = new URL(req.url);
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);
  const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
  const categoryId = url.searchParams.get("categoryId");
  const isActiveParam = url.searchParams.get("isActive");

  let items = listProducts();
  // Backend mencari di `lower(name)` dan `lower(sku)` saja — deskripsi & nama kategori
  // TIDAK ikut. Dicocokkan di sini supaya hasil mock tidak lebih murah hati dari aslinya.
  if (search) {
    items = items.filter(
      (p) => p.name.toLowerCase().includes(search) || p.sku.toLowerCase().includes(search),
    );
  }
  if (categoryId) items = items.filter((p) => p.categoryId === categoryId);
  if (isActiveParam === "true" || isActiveParam === "false") {
    items = items.filter((p) => p.isActive === (isActiveParam === "true"));
  }

  const start = page * size;
  const slice = items.slice(start, start + size);
  return apiSuccess(pageOf(slice, page, size, items.length), req);
}

export async function POST(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const body = (await req.json().catch(() => ({}))) as Partial<Product>;

  const errors: Record<string, string> = {};
  if (!body.name?.trim()) errors.name = "Nama produk wajib diisi.";
  else if (body.name.length > MAX.name) errors.name = `Nama produk maksimal ${MAX.name} karakter.`;
  if (!body.categoryId) errors.categoryId = "Kategori wajib dipilih.";
  else if (!findCategory(body.categoryId)) errors.categoryId = "Kategori tidak ditemukan.";
  if (body.basePrice == null || body.basePrice < 0) errors.basePrice = "Harga dasar wajib diisi.";
  if (!body.unit?.trim()) errors.unit = "Satuan wajib diisi.";
  else if (body.unit.length > MAX.unit) errors.unit = `Satuan maksimal ${MAX.unit} karakter.`;
  if (body.sku && body.sku.length > MAX.sku) errors.sku = `Kode SKU maksimal ${MAX.sku} karakter.`;
  if (Object.keys(errors).length) return apiValidationFailed("Validation failed", errors, req);

  // SKU kosong → dibuat sistem (MOCK-ONLY: backend masih menuntut `sku` @NotBlank).
  const sku = body.sku?.trim() || nextSku(body.categoryId!);
  if (skuTaken(sku)) {
    return apiConflict(`Produk dengan SKU '${sku}' sudah ada`, req);
  }

  const created: Product = {
    id: crypto.randomUUID(),
    sku,
    name: body.name!.trim(),
    categoryId: body.categoryId!,
    categoryName: findCategory(body.categoryId!)?.name,
    basePrice: body.basePrice!,
    unit: body.unit!.trim(),
    lowStockThreshold: body.lowStockThreshold ?? 0,
    isActive: body.isActive ?? true,
    description: body.description ?? null,
  };
  return apiCreated(insertProduct(created), req);
}
