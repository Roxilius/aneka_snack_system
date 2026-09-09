import "server-only";
import type { SystemSetting } from "@anekasnack/types";
import { systemSettingsSchema } from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";

/**
 * Read model layar Pengaturan (UC-O-25).
 *
 * Satu sumber untuk seluruh halaman, tanpa parameter: backend mengirim SELURUH baris
 * sekaligus dan sudah mengurutkannya per kategori. Penyaringan per kategori memang ada
 * di endpoint (`?category=`), tetapi tidak dipakai di sini — layar memajang semua grup,
 * dan memanggilnya tiga kali hanya menghasilkan tiga potret waktu yang bisa berselisih.
 */
export async function listSystemSettingsView(): Promise<ApiResult<SystemSetting[]>> {
  return serverApiGet<SystemSetting[]>("/api/system-settings", systemSettingsSchema);
}
