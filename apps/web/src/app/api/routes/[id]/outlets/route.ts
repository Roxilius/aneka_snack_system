import {
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
} from "@/shared/api/response";
import { findOutlet, findRoute, replaceRouteOutlets } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";
import { validateAssignOutletsBody } from "../../_validate";

/**
 * KLASTER MOCK. Meniru §4.7 `POST /routes/{id}/outlets` — GANTI SELURUH SUSUNAN.
 *
 * Outlet yang TIDAK ada di payload dikeluarkan dari rute, dan daftar KOSONG berarti
 * rute dikosongkan sepenuhnya. Itu perintah yang sah, bukan kecelakaan: layar
 * menyunting urutan sebagai satu draf lalu menyimpannya sekali, sehingga "keluarkan
 * outlet" cukup menghapus barisnya tanpa endpoint delete tersendiri.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  if (!findRoute(id)) return apiNotFound("Rute tidak ditemukan", req);

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = validateAssignOutletsBody(raw);
  if (!result.ok) return apiValidationFailed("Validation failed", result.errors, req);

  // Outlet ngawur = 404, sama dengan `RouteServiceImpl.replaceAssignments` — bukan
  // diabaikan diam-diam, yang akan membuat sebagian urutan hilang tanpa pesan apa pun.
  const unknown = result.entries.find((entry) => !findOutlet(entry.outletId));
  if (unknown) return apiNotFound(`Outlet ${unknown.outletId} tidak ditemukan`, req);

  const updated = replaceRouteOutlets(id, result.entries);
  if (!updated) return apiNotFound("Rute tidak ditemukan", req);
  // Balasan = rute lengkap setelah disimpan, seperti backend: layar langsung memakai
  // susunan baru tanpa perlu satu putaran permintaan lagi.
  return apiSuccess(updated, req);
}
