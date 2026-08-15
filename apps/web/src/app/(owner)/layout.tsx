import { requirePermissionPage, LogoutButton } from "@/features/auth";
import { AppShell } from "@/shared/ui/app-shell";
import { AreaSwitchLink } from "@/shared/ui/area-switch-link";
import { OWNER_NAV } from "@/shared/nav/nav-config";
import { hasPermission } from "@/shared/lib/rbac";
import { PERMISSIONS } from "@anekasnack/constants";

// Shell owner — guard permission dashboard:view_owner (RBAC granular, bukan nama role).
export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePermissionPage(PERMISSIONS.DASHBOARD_VIEW_OWNER);
  /**
   * Tautan ke area gudang muncul HANYA bila izinnya dipegang — izin yang sama persis
   * dengan yang dijaga layout `(warehouse)`, jadi tautan ini tak pernah bisa mengantar
   * seseorang ke `/403`. Owner memegangnya (seed memberinya seluruh katalog), staf gudang
   * tidak memegang izin owner sehingga tak melihat arah sebaliknya.
   */
  const bolehKeGudang = hasPermission(user, PERMISSIONS.DASHBOARD_VIEW_WAREHOUSE);

  return (
    <AppShell
      user={user}
      sections={OWNER_NAV}
      areaLabel="Back Office · Owner"
      logoutSlot={<LogoutButton />}
      areaSwitchSlot={
        bolehKeGudang ? (
          <AreaSwitchLink href="/warehouse/dashboard" label="Buka area Gudang" />
        ) : undefined
      }
    >
      {children}
    </AppShell>
  );
}
