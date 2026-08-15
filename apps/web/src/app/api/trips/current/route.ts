import { apiForbidden, apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { findCurrentTripForSales } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";

/**
 * KLASTER MOCK. Meniru §6.1: `GET /trips/current` (`trip:read_own`) — pintu masuk
 * aplikasi sales.
 *
 * Izinnya sengaja BUKAN `trip:read`. V003 §9.11 menolak memberikan izin itu kepada sales
 * karena `GET /trips` tak menyaring per-pemilik dan `GET /trips/{id}` membawa `summary`
 * berisi kas & piutang SELURUH trip. Endpoint ini menutup keduanya lewat BENTUK, bukan
 * tambalan: pemiliknya diambil dari sesi — tidak pernah dari query — dan yang dibalas
 * `Trip`, yang memang tidak punya `summary`.
 *
 * Menjawab `data: null` saat sales sedang antar-trip. Itu keadaan NORMAL setiap
 * pergantian trip; menjadikannya 404 memaksa klien memperlakukan hari biasa sebagai
 * kegagalan.
 *
 * Route ini dipakai MOBILE, bukan layar web mana pun — satu-satunya di klaster mock yang
 * begitu. Cara membuktikannya: arahkan `EXPO_PUBLIC_API_BASE_URL` mobile ke server Next ini
 * (docs/FE-MOCK-CHECKLIST.md, "Mode ROUTE MOCK WEB").
 */
export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.TRIP_READ_OWN)) {
    return apiForbidden("Tidak punya izin melihat trip sendiri", req);
  }

  return apiSuccess(findCurrentTripForSales(user.id) ?? null, req);
}
