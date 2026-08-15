import {
  apiCreated,
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiUnprocessable,
  apiValidationFailed,
  pageOf,
} from "@/shared/api/response";
import { insertStockTitip, listStockTitips } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PACKAGE_TYPES, PERMISSIONS, STOCK_CONDITIONS, TITIP_PLACE_TYPES } from "@anekasnack/constants";
import type { StockTitip, StockTitipItem, TitipPlaceType } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §6.4: `GET /stock/titips?tripId&status` (`titip:read`) +
 * `POST /stock/titips` (`titip:create`).
 *
 * `tripId` OPSIONAL pada GET dan itu inti aturannya: titipan yang belum diambil bertahan
 * MELEWATI penutupan trip (UC-O-17 Alt-A), jadi `?status=OPEN` tanpa `tripId` wajib tetap
 * memuat titipan milik trip yang sudah `CLOSED`. Barang perusahaan yang masih berada di
 * tempat orang lain tidak boleh hilang dari daftar hanya karena tripnya selesai.
 *
 * `POST` dibuat 13 Agu 2026 bersama layar titip di mobile; pemakainya outbox mobile,
 * bukan layar web mana pun. Pengambilannya ada di `/stock/titip-pickups`.
 */
export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.TITIP_READ)) {
    return apiForbidden("Tidak punya izin melihat titipan", req);
  }

  const url = new URL(req.url);
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);
  const items = listStockTitips({
    tripId: url.searchParams.get("tripId") || undefined,
    status: (url.searchParams.get("status") as StockTitip["status"]) || undefined,
  });

  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}

/**
 * Menitipkan barang — **titip = parkir stok, BUKAN konsinyasi**: barangnya tidak dijual.
 *
 * `titipPlace` dikirim sebagai NAMA + jenis, bukan `titipLocationId`: tempat penitipan
 * tak pernah didaftarkan lebih dulu (sales menitip di warung yang kebetulan bersedia),
 * jadi server yang MEMBUAT-atau-MENEMUKAN lokasi `CARGO_TITIP`-nya. Menuntut id di sini
 * berarti sales harus mendaftarkan warung itu sebelum boleh menitip.
 *
 * Beberapa baris untuk produk yang SAMA diterima apa adanya (dua kardus) — hanya
 * movement-nya yang diagregasi per (produk, kondisi).
 */
export async function POST(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.TITIP_CREATE)) {
    return apiForbidden("Tidak punya izin menitipkan barang", req);
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const tripId = typeof body.tripId === "string" ? body.tripId : "";
  const sourceLocationId =
    typeof body.sourceLocationId === "string" ? body.sourceLocationId : "";
  const createdTz = typeof body.createdTz === "string" ? body.createdTz : "";
  const rawPlace = (body.titipPlace ?? {}) as Record<string, unknown>;
  const placeName = typeof rawPlace.name === "string" ? rawPlace.name.trim() : "";
  const placeType = String(rawPlace.type ?? "") as TitipPlaceType;
  const rawItems = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];

  if (!tripId) errors.tripId = "Trip wajib disebutkan.";
  if (!sourceLocationId) errors.sourceLocationId = "Lokasi asal wajib disebutkan.";
  if (!createdTz) errors.createdTz = "Zona waktu wajib dikirim klien.";
  if (!placeName) errors["titipPlace.name"] = "Nama tempat titip wajib diisi.";
  if (placeName.length > 100) errors["titipPlace.name"] = "Nama tempat maksimal 100 karakter.";
  if (!TITIP_PLACE_TYPES.includes(placeType)) {
    errors["titipPlace.type"] = "Jenis tempat titip tidak dikenal.";
  }
  if (rawItems.length === 0) errors.items = "Daftar barang tidak boleh kosong.";

  const items: StockTitipItem[] = [];
  for (const [index, raw] of rawItems.entries()) {
    const qty = Number(raw.qty);
    const condition = (raw.condition ?? "GOOD") as StockTitipItem["condition"];
    if (!raw.productId || !Number.isInteger(qty) || qty <= 0) {
      errors[`items[${index}]`] = "Produk dan jumlah (bilangan bulat positif) wajib diisi.";
      continue;
    }
    if (!STOCK_CONDITIONS.includes(condition)) {
      errors[`items[${index}].condition`] = "Kondisi barang tidak dikenal.";
      continue;
    }
    const packageType = (raw.packageType ?? "KARDUS") as NonNullable<
      StockTitipItem["packageType"]
    >;
    items.push({
      packageLabel: typeof raw.packageLabel === "string" ? raw.packageLabel.trim() || null : null,
      packageType: PACKAGE_TYPES.includes(packageType) ? packageType : "KARDUS",
      productId: String(raw.productId),
      condition,
      qty,
      weightKg: raw.weightKg === undefined || raw.weightKg === null ? null : Number(raw.weightKg),
    });
  }

  if (Object.keys(errors).length > 0) {
    return apiValidationFailed("Periksa kembali data penitipan", errors, req);
  }

  const hasil = insertStockTitip({
    tripId,
    sourceLocationId,
    titipPlace: { name: placeName, type: placeType },
    titipedAt: typeof body.titipedAt === "string" ? body.titipedAt : null,
    notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
    items,
    createdTz,
  });

  if ("error" in hasil) {
    return hasil.error === "NOT_FOUND"
      ? apiNotFound(hasil.message, req)
      : apiUnprocessable(hasil.message, "STOCK_INSUFFICIENT", req);
  }
  return apiCreated(hasil.titip, req);
}
