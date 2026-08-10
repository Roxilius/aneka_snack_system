import { apiSuccess, apiUnauthorized, pageOf } from "@/shared/api/response";
import { listProvinces } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §4.8: `GET /provinces?search&page&size` — paginated, dijaga
 * sekadar "sudah login" (bukan `outlet:read`), persis seperti ProvinceController.
 *
 * Paginated meski isinya cuma 38 baris: dropdown mencari di server, dan mekanismenya
 * harus sama untuk daftar sekecil ini maupun daftar outlet yang ribuan.
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const url = new URL(req.url);
  const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  let items = [...listProvinces()].sort((a, b) => a.name.localeCompare(b.name));
  // Hanya nama — `ProvinceRepository.search` juga tidak mencari lewat kode BPS.
  if (search) items = items.filter((p) => p.name.toLowerCase().includes(search));

  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}
