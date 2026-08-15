import "server-only";
import type { WarehouseDashboard } from "@anekasnack/types";
import { warehouseDashboardSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";

/**
 * View model dashboard GUDANG (§14.2). LAYER PERMANEN.
 *
 * **Tanpa route mock.** Layar ini dibangun langsung di atas `GET /dashboard/warehouse`
 * yang sudah ada & ber-test di backend sejak 11 Agu 2026 (`DashboardController`), dan
 * sejak 13 Agu 2026 fitur baru memang tidak lagi menyediakan mock (lihat CLAUDE.md
 * "Fitur baru: langsung ke backend nyata"). Konsekuensinya harus disebut jujur: dengan
 * `API_BASE_URL` kosong, permintaan ini mendarat di `src/app/api/dashboard/warehouse`
 * yang tidak ada → 404, dan layar merender keadaan gagal-muat. Itu bentuk yang dipilih,
 * bukan cacat — untuk mencobanya, isi env dan nyalakan backend.
 *
 * **Tanpa query.** Berbeda dari §14.1, gudang selalu bercerita tentang keadaan SEKARANG:
 * tidak ada pemilih periode, jadi tidak ada state URL yang perlu dibaca.
 *
 * Mengembalikan `ApiResult`, BUKAN `WarehouseDashboard | null` — layar perlu membedakan
 * sesi habis, izin kurang, backend mati, dan respons yang melanggar kontrak.
 */
export async function getWarehouseDashboardView(): Promise<ApiResult<WarehouseDashboard>> {
  return serverApiGet<WarehouseDashboard>("/api/dashboard/warehouse", warehouseDashboardSchema);
}
