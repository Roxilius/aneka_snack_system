import "server-only";
import type { OwnerDashboard } from "@anekasnack/types";
import { ownerDashboardSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import type { DashboardPeriod } from "../periods";

/**
 * View model dashboard owner (SSR). LAYER PERMANEN. Endpoint §14.1 **sudah ada di backend**
 * (`DashboardController`, 11 Agu 2026): mode mock dilayani `app/api/dashboard/owner`, dan
 * saat `API_BASE_URL` diisi permintaannya benar-benar sampai ke Spring Boot.
 *
 * Sampai 11 Agu 2026 komentar ini menjanjikan hal yang sama padahal controllernya belum
 * ada — endpointnya membalas 404 dan layar ini merender keadaan gagal-muat. Kalimatnya
 * ditulis ulang bersama endpoint-nya, bukan sesudahnya, supaya tidak ada jeda ketika
 * dokumentasi terdekat dengan kode justru yang paling menyesatkan.
 *
 * Konstanta periode TIDAK di sini melainkan di `../periods` (modul murni), karena
 * komponen klien memakainya dan berkas ini `server-only`.
 *
 * Mengembalikan `ApiResult`, BUKAN `OwnerDashboard | null`: layar perlu membedakan
 * sesi habis, server rusak, jaringan putus, dan respons melanggar kontrak —
 * meratakannya jadi satu nilai membuat semua kegagalan berbunyi sama.
 */
export async function getOwnerDashboardView(
  period: DashboardPeriod,
): Promise<ApiResult<OwnerDashboard>> {
  return serverApiGet<OwnerDashboard>(
    `/api/dashboard/owner?period=${period}`,
    ownerDashboardSchema,
  );
}
