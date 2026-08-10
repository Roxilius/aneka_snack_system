import { apiNotFound, apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { findProvince } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §4.8: `GET /provinces/{id}`.
 *
 * Ada khusus untuk melabeli filter provinsi — URL daftar outlet hanya menyimpan
 * `provinceId`, dan menampilkan UUID mentah di toolbar bukan pilihan.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const { id } = await ctx.params;
  const province = findProvince(id);
  if (!province) return apiNotFound("Provinsi tidak ditemukan", req);
  return apiSuccess(province, req);
}
