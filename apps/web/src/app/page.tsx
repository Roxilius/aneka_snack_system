import { redirect } from "next/navigation";
import { getSessionUser } from "@/features/auth";
import { hasPermission } from "@/shared/lib/rbac";
import { PERMISSIONS } from "@anekasnack/constants";

/**
 * Entry: arahkan ke dashboard sesuai izin. Placeholder routing (belum landing page).
 *
 * Kedua arah ditulis EKSPLISIT, dan yang tak cocok jatuh ke `/403` — bukan ke
 * `/owner/dashboard` sebagai default seperti versi sebelumnya. Default itu membuat
 * setiap peran yang tak punya dashboard sendiri dilempar ke layar owner lalu ditolak
 * guard-nya: pengguna melihat `/403` tanpa tahu kenapa, dan yang salah bukan izinnya
 * melainkan pengarahannya. Mendarat di `/403` secara langsung setidaknya jujur.
 *
 * Sejak login menegakkan platform (`RolePlatformPolicy`), sales tidak lagi sampai ke
 * sini. Cabang default yang benar tetap dipertahankan supaya bug yang sama tidak
 * kembali diam-diam lewat peran baru.
 */
export default async function Home() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (hasPermission(user, PERMISSIONS.DASHBOARD_VIEW_OWNER)) redirect("/owner/dashboard");
  if (hasPermission(user, PERMISSIONS.DASHBOARD_VIEW_WAREHOUSE)) redirect("/warehouse/dashboard");
  redirect("/403");
}
