import { requirePermissionPage, LogoutButton } from "@/features/auth";
import { AppShell } from "@/shared/ui/app-shell";
import { OWNER_NAV } from "@/shared/nav/nav-config";
import { PERMISSIONS } from "@anekasnack/constants";

// Shell owner — guard permission dashboard:view_owner (RBAC granular, bukan nama role).
export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePermissionPage(PERMISSIONS.DASHBOARD_VIEW_OWNER);
  return (
    <AppShell
      user={user}
      sections={OWNER_NAV}
      areaLabel="Back Office · Owner"
      logoutSlot={<LogoutButton />}
    >
      {children}
    </AppShell>
  );
}
