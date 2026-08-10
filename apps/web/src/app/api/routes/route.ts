import {
  apiConflict,
  apiCreated,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
  pageOf,
} from "@/shared/api/response";
import {
  findOutlet,
  insertRoute,
  listRoutes,
  listRoutesByOutlet,
  routeNameTaken,
} from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";
import { validateRouteBody } from "./_validate";

/**
 * KLASTER MOCK. Meniru §4.7: `GET /routes?outletId&page&size` (route:read) +
 * `POST /routes` (route:create).
 *
 * `?outletId=` menyaring ke rute yang MEMUAT outlet itu — disaring di sini, bukan
 * dengan mengirim seluruh rute lalu memfilter di layar: daftar di layar hanya memuat
 * satu halaman, sehingga rute yang memuat outlet itu bisa saja tidak ikut termuat dan
 * kartunya diam-diam berbunyi "tidak masuk rute".
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const url = new URL(req.url);
  const outletId = url.searchParams.get("outletId")?.trim();
  const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  let items = outletId ? listRoutesByOutlet(outletId) : listRoutes();
  // Pencarian nama — toolbar daftar rute memakainya. Backend belum menerima `?search`
  // pada endpoint ini, jadi ini SATU-SATUNYA tempat filternya hidup; begitu backend
  // menambahkannya, blok ini ikut mati bersama klaster mock.
  if (search) items = items.filter((r) => r.name.toLowerCase().includes(search));

  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}

export async function POST(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = validateRouteBody(raw);
  if (!result.ok) return apiValidationFailed("Validation failed", result.errors, req);

  const { name, description, outletIds } = result.body;
  // 409, bukan 400: ini bentrok IDENTITAS — cerminan uq_routes_name_active (V005).
  if (routeNameTaken(name)) {
    return apiConflict(`Rute dengan nama '${name}' sudah ada`, req);
  }

  // Outlet ngawur = 404, sama dengan `RouteServiceImpl.replaceAssignments` — bukan
  // diabaikan diam-diam, yang akan membuat rute lahir dengan susunan setengah.
  const unknown = outletIds.find((id) => !findOutlet(id));
  if (unknown) return apiNotFound(`Outlet ${unknown} tidak ditemukan`, req);

  return apiCreated(
    insertRoute({
      id: crypto.randomUUID(),
      name,
      description,
      // sequenceOrder berjalan 1..n sesuai urutan kirim (§4.7).
      outlets: outletIds.map((outletId, i) => ({
        outletId,
        outletName: findOutlet(outletId)?.name ?? null,
        sequenceOrder: i + 1,
      })),
    }),
    req,
  );
}
