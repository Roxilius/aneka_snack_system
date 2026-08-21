import {
  apiCreated,
  apiForbidden,
  apiSuccess,
  apiUnauthorized,
  apiUnprocessable,
  apiValidationFailed,
  pageOf,
} from "@/shared/api/response";
import { insertCargoShipment, listCargoShipments } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";
import type { CargoShipment, PackingListItem } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §6.2: `GET /cargo/shipments?tripId&status` (`cargo:read`) +
 * `POST /cargo/shipments` (`cargo:create`).
 *
 * `POST` yang menyebut `topupRequestId` MENGGERAKKAN status permintaan itu sendiri ke
 * `FULFILLED`/`PARTIALLY_FULFILLED` — itulah sebabnya tidak ada endpoint "Penuhi"
 * tersendiri (UC-W-13 Alt-A). Aksi yang mengubah status tanpa menerbitkan cargo hanya
 * melaporkan barang terkirim yang sebenarnya masih di gudang.
 *
 * Pengambilan (`/{id}/pickup`) sengaja TIDAK dibuat: `cargo:pickup` milik sales, dan
 * layar web tidak punya jalur untuk itu. Route mock tanpa layar adalah kode yang tak
 * pernah dibuktikan benar.
 */
export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  // Dua izin, seperti endpoint aslinya (21 Agu 2026): `cargo:read` melihat semua,
  // `cargo:read_own` hanya trip miliknya. Mock ini tidak MENYARING per-pemilik — ia
  // melayani web, yang hanya dipakai owner & gudang, dan keduanya memegang `cargo:read`.
  // Yang dijaga di sini cuma agar mock tidak menolak izin yang seed-nya terima.
  if (!can(user, PERMISSIONS.CARGO_READ) && !can(user, PERMISSIONS.CARGO_READ_OWN)) {
    return apiForbidden("Tidak punya izin melihat kiriman cargo", req);
  }

  const url = new URL(req.url);
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);
  const items = listCargoShipments({
    tripId: url.searchParams.get("tripId") || undefined,
    status: (url.searchParams.get("status") as CargoShipment["status"]) || undefined,
  });

  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}

export async function POST(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.CARGO_CREATE)) {
    return apiForbidden("Tidak punya izin mengirim cargo", req);
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const tripId = typeof body.tripId === "string" ? body.tripId : "";
  const sourceLocationId =
    typeof body.sourceLocationId === "string" ? body.sourceLocationId : "";
  const expedition = typeof body.expedition === "string" ? body.expedition.trim() : "";
  const destinationCity =
    typeof body.destinationCity === "string" ? body.destinationCity.trim() : "";
  const createdTz = typeof body.createdTz === "string" ? body.createdTz : "";
  const rawItems = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];

  if (!tripId) errors.tripId = "Trip tujuan wajib dipilih.";
  if (!sourceLocationId) errors.sourceLocationId = "Lokasi gudang asal wajib dipilih.";
  if (!expedition) errors.expedition = "Ekspedisi wajib diisi.";
  if (!destinationCity) errors.destinationCity = "Kota tujuan wajib diisi.";
  if (!createdTz) errors.createdTz = "Zona waktu wajib dikirim klien.";
  if (rawItems.length === 0) errors.items = "Packing list tidak boleh kosong.";

  const items: PackingListItem[] = [];
  for (const [index, raw] of rawItems.entries()) {
    const qty = Number(raw.qty);
    if (!raw.productId || !Number.isInteger(qty) || qty <= 0) {
      errors[`items[${index}]`] = "Produk dan jumlah (bilangan bulat positif) wajib diisi.";
      continue;
    }
    items.push({
      packageLabel: typeof raw.packageLabel === "string" ? raw.packageLabel.trim() || null : null,
      packageType: (raw.packageType as PackingListItem["packageType"]) ?? "KARDUS",
      productId: String(raw.productId),
      condition: (raw.condition as PackingListItem["condition"]) ?? "GOOD",
      qty,
      weightKg: raw.weightKg === undefined || raw.weightKg === null ? null : Number(raw.weightKg),
    });
  }

  if (Object.keys(errors).length > 0) {
    return apiValidationFailed("Periksa kembali data kiriman", errors, req);
  }

  const hasil = insertCargoShipment({
    tripId,
    topupRequestId: typeof body.topupRequestId === "string" ? body.topupRequestId : null,
    sourceLocationId,
    expedition,
    trackingNo: typeof body.trackingNo === "string" ? body.trackingNo.trim() || null : null,
    destinationCity,
    destinationLoket:
      typeof body.destinationLoket === "string" ? body.destinationLoket.trim() || null : null,
    estimatedArrivalAt:
      typeof body.estimatedArrivalAt === "string" ? body.estimatedArrivalAt : null,
    totalWeightKg:
      body.totalWeightKg === undefined || body.totalWeightKg === null
        ? null
        : Number(body.totalWeightKg),
    notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
    items,
    createdTz,
  });

  if ("error" in hasil) return apiUnprocessable(hasil.error, "STOCK_INSUFFICIENT", req);
  return apiCreated(hasil.shipment, req);
}
