import { requirePermissionPage, LogoutButton } from "@/features/auth";
import { AppShell } from "@/shared/ui/app-shell";
import { WAREHOUSE_NAV } from "@/shared/nav/nav-config";
import { PERMISSIONS } from "@anekasnack/constants";

// Shell warehouse — guard permission dashboard:view_warehouse (RBAC granular).
export default async function WarehouseLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePermissionPage(PERMISSIONS.DASHBOARD_VIEW_WAREHOUSE);
  return (
    <AppShell
      user={user}
      sections={WAREHOUSE_NAV}
      areaLabel="Back Office · Gudang"
      logoutSlot={<LogoutButton />}
    >
      {children}
    </AppShell>
  );
}
