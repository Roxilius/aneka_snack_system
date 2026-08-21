import { salesDashboardSchema } from "@anekasnack/contracts";
import { dashboardDao } from "@/src/db/dao";
import { apiFetch } from "@/src/services/http/client";

/**
 * Baca-online dashboard sales, dengan penulisan TEMBUS ke cache SQLite (pola yang sama
 * dengan jalur baca dokumen lapangan — lihat `src/sync/field.ts`).
 *
 * TANPA blok `if (env.useMock)` — fitur yang dimulai setelah 13 Agu 2026 memakai jalur
 * HTTP-nya langsung (CLAUDE.md, "Fitur baru: langsung ke backend nyata"). Dengan
 * `EXPO_PUBLIC_API_BASE_URL` kosong layar ini memang tidak berdata; itu bentuk yang
 * dipilih, bukan kerusakan.
 *
 * Hasilnya SELALU ditulis ke cache, bukan disimpan di state layar: itulah yang membuat
 * angka tetap terpajang saat sinyal hilang di tengah rute (UC-S-04 Alt-A), dan yang
 * membuat layar bisa mengaku "belum tersinkron" alih-alih kosong tanpa keterangan.
 *
 * Kegagalan DILEMPAR dari sini. Yang menerjemahkannya menjadi kalimat adalah hook —
 * lapisan api tidak tahu apakah pemanggilnya punya cache untuk ditampilkan.
 */
export async function refreshSalesDashboard(): Promise<void> {
  // TANPA query parameter: layar ini potret TRIP yang sedang dijalani, bukan laporan
  // periode (§14.3, 19 Agu 2026). Pemilih periode dicabut karena angkanya berlingkup
  // trip — "hari ini dari 30 outlet rute" adalah pecahan yang dua sisinya berbeda lingkup.
  const data = await apiFetch("/api/dashboard/sales", salesDashboardSchema);
  // Waktu PERANGKAT, bukan waktu server: yang ditanyakan sales adalah "kapan terakhir
  // aku berhasil menghubungi kantor", dan itu peristiwa yang terjadi di ponselnya.
  dashboardDao.save(data, new Date().toISOString());
}
