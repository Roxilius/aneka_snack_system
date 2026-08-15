import {
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiUnprocessable,
  apiValidationFailed,
} from "@/shared/api/response";
import { cargoPickup } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS, STOCK_CONDITIONS } from "@anekasnack/constants";
import type { StockCondition } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §6.2: `POST /cargo/shipments/{id}/pickup` (`cargo:pickup`).
 *
 * Milik SALES, lahir dari mobile lewat outbox — tidak ada layar web yang memanggilnya.
 * Dibuat 13 Agu 2026 bersama layar ambil-cargo di mobile.
 *
 * Stok berpindah `CARGO_IN_TRANSIT` → van, shipment naik ke `PICKED_UP`. **Tidak ada
 * status `ARRIVED`** (dibuang 19 Jul 2026): gudang tak punya cara mengetahui kapan barang
 * tiba di loket, jadi status itu akan selalu diisi tebakan.
 *
 * Sisa yang tidak muat di van BUKAN urusan endpoint ini — ia dokumen titip tersendiri
 * (`POST /stock/titips` dengan `sourceLocationId` = lokasi transit cargo). Satu dokumen
 * yang memindahkan stok ke dua arah tak bisa lagi menjawab berapa yang benar-benar naik van.
 *
 * Balasannya 200, bukan 201: yang dikirim balik adalah perubahan pada kiriman yang sudah
 * ada, bukan sumber daya baru yang bisa dialamati sendiri.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.CARGO_PICKUP)) {
    return apiForbidden("Tidak punya izin mengambil cargo", req);
  }

  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const createdTz = typeof body.createdTz === "string" ? body.createdTz : "";
  const rawItems = Array.isArray(body.receivedItems)
    ? (body.receivedItems as Record<string, unknown>[])
    : [];

  if (!createdTz) errors.createdTz = "Zona waktu wajib dikirim klien.";
  if (rawItems.length === 0) errors.receivedItems = "Barang yang diterima tidak boleh kosong.";

  const receivedItems: { productId: string; qty: number; condition: StockCondition }[] = [];
  for (const [index, raw] of rawItems.entries()) {
    const qty = Number(raw.qty);
    const condition = (raw.condition ?? "GOOD") as StockCondition;
    if (!raw.productId || !Number.isInteger(qty) || qty <= 0) {
      errors[`receivedItems[${index}]`] =
        "Produk dan jumlah (bilangan bulat positif) wajib diisi.";
      continue;
    }
    if (!STOCK_CONDITIONS.includes(condition)) {
      errors[`receivedItems[${index}].condition`] = "Kondisi barang tidak dikenal.";
      continue;
    }
    receivedItems.push({ productId: String(raw.productId), qty, condition });
  }

  if (Object.keys(errors).length > 0) {
    return apiValidationFailed("Periksa kembali barang yang diterima", errors, req);
  }

  const hasil = cargoPickup(id, {
    pickedAt: typeof body.pickedAt === "string" ? body.pickedAt : null,
    notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
    receivedItems,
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
