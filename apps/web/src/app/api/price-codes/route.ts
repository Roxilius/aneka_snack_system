import {
  apiConflict,
  apiCreated,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
  pageOf,
} from "@/shared/api/response";
import { insertPriceCode, listPriceCodes, priceCodeTaken } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";
import { validatePriceCodeBody } from "./_validate";
import type { PriceCode } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §4.6: `GET /price-codes?search` (price_code:read, paginated)
 * + `POST /price-codes` (price_code:create).
 *
 * `itemCount`/`outletCount` DIHITUNG dari state (lihat `mock-store`), bukan dibaca dari
 * fixture — persis seperti query agregat backend. Kalau mock memakai angka tersimpan,
 * menambah outlet di mode mock tidak akan mengubah "dipakai N outlet", dan bug
 * perhitungannya baru terlihat setelah pindah ke BE.
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const url = new URL(req.url);
  const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  let items = [...listPriceCodes()].sort((a, b) => a.code.localeCompare(b.code));
  // Kode ATAU nama — sama dengan `PriceCodeRepository.search`; owner menyebut daftar
  // ini dengan keduanya ("A" maupun "grosir").
  if (search) {
    items = items.filter(
      (c) => c.code.toLowerCase().includes(search) || c.name.toLowerCase().includes(search),
    );
  }
  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}

export async function POST(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  const result = validatePriceCodeBody(raw);
  if (!result.ok) return apiValidationFailed("Validation failed", result.errors, req);

  if (priceCodeTaken(result.body.code)) {
    return apiConflict(`Price code dengan kode '${result.body.code}' sudah ada`, req);
  }

  const created: PriceCode = {
    id: crypto.randomUUID(),
    ...result.body,
    isActive: true,
    itemCount: 0,
    outletCount: 0,
    createdAt: new Date().toISOString(),
  };
  return apiCreated(insertPriceCode(created), req);
}
