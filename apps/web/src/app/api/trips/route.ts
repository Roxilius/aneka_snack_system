import {
  apiCreated,
  apiForbidden,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
  pageOf,
} from "@/shared/api/response";
import { hasRunningTrip, insertTrip, listTrips } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { PERMISSIONS } from "@anekasnack/constants";
import type { TripStatus } from "@anekasnack/types";

/**
 * KLASTER MOCK. Meniru §6.1: `GET /trips?salesUserId&status` (`trip:read`) +
 * `POST /trips` (`trip:create`).
 *
 * Izinnya BERBEDA per method, sama seperti `TripController`: gudang boleh membaca daftar
 * trip (ia harus memilih trip mana yang dimuat vannya) tapi tidak boleh membuatnya
 * (V003 §9.11). Menyamakan keduanya di sini akan membuat mode mock memperlihatkan menu
 * yang backend nyata tolak.
 */
export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.TRIP_READ)) {
    return apiForbidden("Tidak punya izin melihat trip", req);
  }

  const url = new URL(req.url);
  const salesUserId = url.searchParams.get("salesUserId");
  const status = url.searchParams.get("status");
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  const items = listTrips({
    salesUserId: salesUserId || undefined,
    status: (status as TripStatus) || undefined,
  });
  const start = page * size;
  return apiSuccess(pageOf(items.slice(start, start + size), page, size, items.length), req);
}

export async function POST(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.TRIP_CREATE)) {
    return apiForbidden("Tidak punya izin membuat trip", req);
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const routeId = typeof body.routeId === "string" ? body.routeId : "";
  const salesUserId = typeof body.salesUserId === "string" ? body.salesUserId : "";
  const vanLocationId = typeof body.vanLocationId === "string" ? body.vanLocationId : "";
  const plannedStartDate =
    typeof body.plannedStartDate === "string" ? body.plannedStartDate : "";
  const plannedEndDate = typeof body.plannedEndDate === "string" ? body.plannedEndDate : "";
  const createdTz = typeof body.createdTz === "string" ? body.createdTz : "";

  if (!routeId) errors.routeId = "Rute wajib dipilih.";
  if (!salesUserId) errors.salesUserId = "Sales wajib dipilih.";
  if (!vanLocationId) errors.vanLocationId = "Lokasi van wajib dipilih.";
  if (!plannedStartDate) errors.plannedStartDate = "Tanggal mulai wajib diisi.";
  // Rencana selesai sebelum mulai adalah salah ketik yang menghasilkan trip mustahil.
  if (plannedEndDate && plannedStartDate && plannedEndDate < plannedStartDate) {
    errors.plannedEndDate = "Tanggal selesai tidak boleh mendahului tanggal mulai.";
  }
  if (!createdTz) errors.createdTz = "Zona waktu wajib dikirim klien.";

  if (Object.keys(errors).length > 0) {
    return apiValidationFailed("Periksa kembali isian trip", errors, req);
  }

  /**
   * UC-O-16 E1 — yang ditahan hanya trip `IN_PROGRESS`. Menjadwalkan trip BERIKUTNYA
   * untuk sales yang sama tetap boleh; yang tidak boleh adalah dua trip berjalan
   * sekaligus, sebab van dimuat dari nol tiap trip sehingga isinya tak bisa ditelusuri.
   *
   * 422, bukan 400: isiannya sah, keadaan sistemnya yang menolak.
   */
  if (hasRunningTrip(salesUserId)) {
    return apiValidationFailed(
      "Satu sales hanya boleh punya satu trip berjalan",
      { salesUserId: "Sales ini masih punya trip yang sedang berjalan." },
      req,
    );
  }

  return apiCreated(
    insertTrip({
      routeId,
      salesUserId,
      vanLocationId,
      plannedStartDate,
      plannedEndDate: plannedEndDate || null,
      notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
      createdTz,
    }),
    req,
  );
}
