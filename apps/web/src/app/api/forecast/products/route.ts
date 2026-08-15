import { apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { listProductForecasts } from "@/server/mock-store";
import { readSessionId } from "@/app/api/_lib/cookies";

/**
 * KLASTER MOCK. Meniru §14.4: `GET /forecast/products?period=30|60|90&productId` (forecast:view).
 */

/** Jendela yang didukung kontrak — sama persis dengan `ForecastController.ALLOWED_PERIODS`. */
const ALLOWED_PERIODS = [30, 60, 90];
const DEFAULT_PERIOD = 30;

/**
 * `period` tak dikenal DIJATUHKAN ke 30, bukan ditolak 400.
 *
 * Bukan kelonggaran, melainkan menyalin keputusan sadar di `ForecastController`: ini layar
 * ringkasan, dan gagal total karena satu angka di URL lebih merugikan daripada menampilkan
 * jendela baku. Kalau mock di sini menolak sementara backend menjatuhkan, `?period=45`
 * akan menampilkan halaman gagal di satu mode dan data di mode lain.
 */
function parsePeriod(raw: string | null): number {
  const value = Number.parseInt(raw ?? "", 10);
  return ALLOWED_PERIODS.includes(value) ? value : DEFAULT_PERIOD;
}

export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  const url = new URL(req.url);
  const productId = url.searchParams.get("productId");

  // Dihitung untuk periode yang diminta — dulu paramnya diabaikan, sehingga pemilih
  // periode di layar akan tampak mati di mode mock lalu hidup sendiri saat env diisi.
  const items = listProductForecasts(parsePeriod(url.searchParams.get("period")));

  return apiSuccess(productId ? items.filter((f) => f.productId === productId) : items, req);
}
