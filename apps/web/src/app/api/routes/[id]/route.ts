import {
  apiBadRequest,
  apiConflict,
  apiNoContent,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
} from "@/shared/api/response";
import {
  deleteRoute,
  findRoute,
  routeInUse,
  routeNameTaken,
  updateRouteRow,
} from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";
import { validateRouteBody } from "../_validate";

// KLASTER MOCK. Meniru §4.7: GET satuan (+ susunannya) · PUT update · DELETE soft-delete.

/** Satu-satunya sumber halaman `/owner/routes/{id}`: rute + SELURUH susunan outletnya. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  const route = findRoute(id);
  if (!route) return apiNotFound("Rute tidak ditemukan", req);
  return apiSuccess(route, req);
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  if (!findRoute(id)) return apiNotFound("Rute tidak ditemukan", req);

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = validateRouteBody(raw);
  if (!result.ok) return apiValidationFailed("Validation failed", result.errors, req);

  const { name, description } = result.body;
  if (routeNameTaken(name, id)) {
    return apiConflict(`Rute dengan nama '${name}' sudah ada`, req);
  }

  // Susunan outlet TIDAK ikut di sini — ia punya endpointnya sendiri
  // (`POST /{id}/outlets`), supaya mengubah nama tidak pernah bisa menghapus urutan.
  const updated = updateRouteRow(id, { name, description });
  if (!updated) return apiNotFound("Rute tidak ditemukan", req);
  return apiSuccess(updated, req);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  if (!findRoute(id)) return apiNotFound("Rute tidak ditemukan", req);

  /**
   * Guard yang sama dengan `RouteServiceImpl.delete` — 400, bukan 409: ini bukan
   * bentrok identitas melainkan urutan kerja yang belum dipenuhi. Layar menampilkan
   * penolakan ini sebagai jalan keluar ("tutup dulu tripnya"), bukan kegagalan buntu.
   */
  if (routeInUse(id)) {
    return apiBadRequest(
      "Rute masih dipakai trip berjalan, tutup dulu tripnya",
      "VALIDATION_FAILED",
      req,
    );
  }

  deleteRoute(id);
  return apiNoContent(req);
}
