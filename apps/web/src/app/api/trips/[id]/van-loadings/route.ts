import {
  apiCreated,
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiUnprocessable,
  apiValidationFailed,
} from "@/shared/api/response";
import { findTrip, insertVanLoading, listVanLoadings } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";
import type { PackingListItem } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §6.1: `POST /trips/{id}/van-loadings` (`van_loading:create`).
 *
 * `van_loading:create`, BUKAN `stock:movement` (V003 §9.11) — izin lama itu juga membuka
 * `POST /stock/movements`, yaitu mutasi manual tanpa dokumen. Selama keduanya satu izin,
 * "boleh memuat van" diam-diam berarti "boleh mengarang saldo stok".
 *
 * `GET`-nya meniru `GET /trips/{id}/van-loadings` — riwayat muat, terbaru dulu, tanpa
 * halaman (satu trip hanya punya segelintir dokumen: muat awal + susulan).
 *
 * Dijaga `van_loading:read`, bukan `trip:read`: hak membaca packing list harus bisa
 * dicabut tanpa ikut mencabut hak membaca daftar trip.
 *
 * BEDA YANG DISENGAJA dari backend: `sourceLocationId` di sini terisi, di sana null —
 * gudang asal memang tidak pernah disimpan di `trip.trip_van_loadings`, ia hanya hidup
 * di movement yang lahir dari dokumen ini. Mock menyimpannya karena kebetulan bisa;
 * layar TIDAK boleh bergantung padanya.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.VAN_LOADING_READ)) {
    return apiForbidden("Tidak punya izin melihat muat van", req);
  }
  const { id } = await ctx.params;
  if (!findTrip(id)) return apiNotFound("Trip tidak ditemukan", req);
  return apiSuccess(listVanLoadings(id), req);
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.VAN_LOADING_CREATE)) {
    return apiForbidden("Tidak punya izin memuat van", req);
  }

  const { id } = await ctx.params;
  if (!findTrip(id)) return apiNotFound("Trip tidak ditemukan", req);

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const sourceLocationId =
    typeof body.sourceLocationId === "string" ? body.sourceLocationId : "";
  const createdTz = typeof body.createdTz === "string" ? body.createdTz : "";
  const rawItems = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];

  if (!sourceLocationId) errors.sourceLocationId = "Lokasi gudang asal wajib dipilih.";
  if (!createdTz) errors.createdTz = "Zona waktu wajib dikirim klien.";
  if (rawItems.length === 0) errors.items = "Packing list tidak boleh kosong.";

  const items: PackingListItem[] = [];
  for (const [index, raw] of rawItems.entries()) {
    const qty = Number(raw.qty);
    if (!raw.productId || !Number.isInteger(qty) || qty <= 0) {
      errors[`items[${index}]`] = "Produk dan jumlah (bilangan bulat positif) wajib diisi.";
      continue;
    }
    // Hanya GOOD yang boleh naik van — barang rusak/mendekati kedaluwarsa tak dijual
    // keliling, dan mengizinkannya di sini membuat mock menerima dokumen yang backend tolak.
    if (raw.condition !== "GOOD") {
      errors[`items[${index}]`] = "Hanya barang kondisi GOOD yang boleh dimuat ke van.";
      continue;
    }
    items.push({
      packageLabel: typeof raw.packageLabel === "string" ? raw.packageLabel.trim() || null : null,
      packageType: (raw.packageType as PackingListItem["packageType"]) ?? "KARDUS",
      productId: String(raw.productId),
      condition: "GOOD",
      qty,
      weightKg: raw.weightKg === undefined || raw.weightKg === null ? null : Number(raw.weightKg),
    });
  }

  if (Object.keys(errors).length > 0) {
    return apiValidationFailed("Periksa kembali packing list", errors, req);
  }

  const hasil = insertVanLoading(id, { sourceLocationId, items, notes: null, createdTz });
  if ("error" in hasil) {
    // 422 `STOCK_INSUFFICIENT`, bukan 500 — layar memetakan kodenya lewat `messageForCode`
    // dan gudang tahu harus menambah produksi, bukan melaporkan aplikasi rusak.
    return apiUnprocessable(hasil.error, "STOCK_INSUFFICIENT", req);
  }
  return apiCreated(hasil.loading, req);
}
