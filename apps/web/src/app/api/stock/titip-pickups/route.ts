import {
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiUnprocessable,
  apiValidationFailed,
} from "@/shared/api/response";
import { titipPickup } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";

/**
 * KLASTER MOCK. Meniru §6.4: `POST /stock/titip-pickups` (`titip:pickup`).
 *
 * Milik SALES, lahir dari mobile lewat outbox — dibuat 13 Agu 2026 bersama layar titipan.
 *
 * Boleh SEBAGIAN, dan boleh setelah tripnya ditutup. Dokumennya menjadi `PICKED_UP` hanya
 * saat SELURUH baris habis; sisa sebanyak apa pun membuatnya tetap `OPEN`, sebab barang
 * perusahaan yang masih di tempat orang lain tidak boleh hilang dari daftar.
 *
 * Barisnya ditunjuk lewat `titipItemId`, BUKAN `productId`: satu produk boleh punya
 * beberapa baris titip (dua kardus), sehingga produk saja tidak cukup untuk mengetahui
 * baris mana yang berkurang.
 */
export async function POST(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.TITIP_PICKUP)) {
    return apiForbidden("Tidak punya izin mengambil titipan", req);
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const titipId = typeof body.titipId === "string" ? body.titipId : "";
  const createdTz = typeof body.createdTz === "string" ? body.createdTz : "";
  const rawItems = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];

  if (!titipId) errors.titipId = "Dokumen titipan wajib disebutkan.";
  if (!createdTz) errors.createdTz = "Zona waktu wajib dikirim klien.";
  if (rawItems.length === 0) errors.items = "Barang yang diambil tidak boleh kosong.";

  const items: { titipItemId: string; qty: number }[] = [];
  for (const [index, raw] of rawItems.entries()) {
    const qty = Number(raw.qty);
    if (!raw.titipItemId || !Number.isInteger(qty) || qty <= 0) {
      errors[`items[${index}]`] =
        "Baris titipan dan jumlah (bilangan bulat positif) wajib diisi.";
      continue;
    }
    items.push({ titipItemId: String(raw.titipItemId), qty });
  }

  if (Object.keys(errors).length > 0) {
    return apiValidationFailed("Periksa kembali pengambilan titipan", errors, req);
  }

  const hasil = titipPickup({
    titipId,
    pickedAt: typeof body.pickedAt === "string" ? body.pickedAt : null,
    notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
    items,
    createdTz,
  });

  if ("error" in hasil) {
    if (hasil.error === "NOT_FOUND") return apiNotFound(hasil.message, req);
    return hasil.error === "STOCK"
      ? apiUnprocessable(hasil.message, "STOCK_INSUFFICIENT", req)
      : apiUnprocessable(hasil.message, "VALIDATION_FAILED", req);
  }
  return apiSuccess(hasil.pickup, req);
}
