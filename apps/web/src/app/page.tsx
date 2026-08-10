import { redirect } from "next/navigation";
import { getSessionUser } from "@/features/auth";
import { hasPermission } from "@/shared/lib/rbac";
import { PERMISSIONS } from "@anekasnack/constants";

// Entry: arahkan sesuai sesi/role. Placeholder routing (belum landing page).
export default async function Home() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (hasPermission(user, PERMISSIONS.DASHBOARD_VIEW_WAREHOUSE) && !hasPermission(user, PERMISSIONS.DASHBOARD_VIEW_OWNER)) {
    redirect("/warehouse/dashboard");
  }
  redirect("/owner/dashboard");
}
