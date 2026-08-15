import { requirePermissionPage, LogoutButton } from "@/features/auth";
import { AppShell } from "@/shared/ui/app-shell";
import { AreaSwitchLink } from "@/shared/ui/area-switch-link";
import { WAREHOUSE_NAV } from "@/shared/nav/nav-config";
import { hasPermission } from "@/shared/lib/rbac";
import { PERMISSIONS } from "@anekasnack/constants";

/**
 * Shell warehouse — guard permission `dashboard:view_warehouse` (RBAC granular).
 *
 * **Owner memang lolos guard ini, dan itu disengaja**: seed memberinya seluruh katalog
 * izin (V003 `roles CROSS JOIN permissions`). Yang ditambahkan bukan pagar melainkan
 * tautan balik, supaya masuk ke sini jadi tindakan yang disengaja — bukan URL yang
 * ditemukan sendiri lalu disangka bocor. Menguncinya dengan `role.name === "OWNER"` akan
 * menciptakan aturan KEDUA di samping izin, dan keduanya bisa berselisih diam-diam.
 */
export default async function WarehouseLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePermissionPage(PERMISSIONS.DASHBOARD_VIEW_WAREHOUSE);
  const bolehKeOwner = hasPermission(user, PERMISSIONS.DASHBOARD_VIEW_OWNER);

  return (
    <AppShell
      user={user}
      sections={WAREHOUSE_NAV}
      areaLabel="Back Office · Gudang"
      logoutSlot={<LogoutButton />}
      areaSwitchSlot={
        bolehKeOwner ? (
          <AreaSwitchLink href="/owner/dashboard" label="Buka area Owner" />
        ) : undefined
      }
    >
      {children}
    </AppShell>
  );
}
