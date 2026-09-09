import {
  apiConflict,
  apiCreated,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
  pageOf,
} from "@/shared/api/response";
import { insertOutlet, listOutlets, outletCodeTaken } from "@/server/mock-store";
import { currentUser } from "@/app/api/_lib/session";
import { outletFieldsOf, validateOutletBody } from "./_validate";
import type { Outlet } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §4.5: `GET /outlets?status&search&provinceId` (outlet:read,
 * paginated) + `POST /outlets` (outlet:create — status ditentukan peran).
 */

export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
  const provinceId = url.searchParams.get("provinceId");
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  let items = listOutlets();
  if (status) items = items.filter((o) => o.status === status);
  // HANYA nama. `OutletRepository.search` juga begitu — versi lama di sini ikut mencocokkan
  // `code`, sehingga mode mock menemukan outlet yang backend nyata tidak akan temukan.
  if (search) items = items.filter((o) => o.name.toLowerCase().includes(search));
  // Filter yang selama ini diterima lalu diabaikan diam-diam.
  if (provinceId) items = items.filter((o) => o.provinceId === provinceId);

  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}

export async function POST(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = validateOutletBody(raw);
  if (!result.ok) return apiValidationFailed("Validation failed", result.errors, req);

  const { code } = result.body;
  if (code && outletCodeTaken(code)) {
    return apiConflict(`Outlet dengan kode '${code}' sudah ada`, req);
  }

  /**
   * Meniru `OutletServiceImpl.create`: outlet selalu lahir ACTIVE, siapa pun pembuatnya
   * (persetujuan DICABUT 2 Sep 2026). Klien TIDAK mengirim `status` — kalaupun ia
   * mengirimnya, nilai di bawah yang menang.
   */
  const created: Outlet = {
    id: crypto.randomUUID(),
    ...outletFieldsOf(result.body),
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  };
  return apiCreated(insertOutlet(created), req);
}
