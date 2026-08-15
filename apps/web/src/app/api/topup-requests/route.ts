import {
  apiCreated,
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
  pageOf,
} from "@/shared/api/response";
import { insertTopupRequest, listTopupRequests } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";
import type { TopupRequest } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §6.3: `GET /topup-requests?tripId&status` (`topup:read`) +
 * `POST /topup-requests` (`topup:create`).
 *
 * `POST` dibuat 13 Agu 2026 bersama layar top-up di mobile. Pemakainya bukan layar web —
 * layar web hanya MENANGGAPI (tolak, atau terbitkan cargo) — melainkan outbox mobile yang
 * diarahkan ke server ini.
 */
export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.TOPUP_READ)) {
    return apiForbidden("Tidak punya izin melihat permintaan top-up", req);
  }

  const url = new URL(req.url);
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);
  const items = listTopupRequests({
    tripId: url.searchParams.get("tripId") || undefined,
    status: (url.searchParams.get("status") as TopupRequest["status"]) || undefined,
  });

  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}

/**
 * Pengajuan top-up oleh sales — **TIDAK menyentuh stok sama sekali**.
 *
 * Barangnya baru bergerak saat gudang menerbitkan cargo yang menyebut permintaan ini,
 * dan statusnya ikut bergerak SENDIRI di sana (UC-W-13 Alt-A). Itu sebabnya tidak ada
 * endpoint "Penuhi": aksi yang mengubah status tanpa menerbitkan cargo hanya melaporkan
 * barang terkirim yang sebenarnya masih di gudang.
 *
 * `requestedByUserId` diambil dari SESI, bukan dari body: permintaan top-up adalah klaim
 * atas nama seseorang, dan membiarkan klien menyebut namanya sendiri membuat siapa pun
 * bisa mengajukan atas nama sales lain.
 */
export async function POST(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.TOPUP_CREATE)) {
    return apiForbidden("Tidak punya izin mengajukan top-up", req);
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const tripId = typeof body.tripId === "string" ? body.tripId : "";
  const createdTz = typeof body.createdTz === "string" ? body.createdTz : "";
  const destination = typeof body.destination === "string" ? body.destination.trim() : "";
  const rawItems = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];

  if (!tripId) errors.tripId = "Trip wajib disebutkan.";
  if (!createdTz) errors.createdTz = "Zona waktu wajib dikirim klien.";
  if (destination.length > 200) errors.destination = "Tujuan maksimal 200 karakter.";
  // Permintaan tanpa barang tidak berarti apa pun bagi gudang.
  if (rawItems.length === 0) errors.items = "Daftar barang tidak boleh kosong.";

  const items: { productId: string; qty: number }[] = [];
  for (const [index, raw] of rawItems.entries()) {
    const qty = Number(raw.qty);
    if (!raw.productId || !Number.isInteger(qty) || qty <= 0) {
      errors[`items[${index}]`] = "Produk dan jumlah (bilangan bulat positif) wajib diisi.";
      continue;
    }
    items.push({ productId: String(raw.productId), qty });
  }

  if (Object.keys(errors).length > 0) {
    return apiValidationFailed("Periksa kembali permintaan top-up", errors, req);
  }

  const hasil = insertTopupRequest({
    tripId,
    requestedByUserId: user.id,
    destination: destination || null,
    notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
    items,
    createdTz,
  });

  if ("error" in hasil) return apiNotFound(hasil.message, req);
  return apiCreated(hasil.request, req);
}
