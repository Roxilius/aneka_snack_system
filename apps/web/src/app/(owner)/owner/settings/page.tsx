import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import { SettingsSkeleton, SettingsView, listSystemSettingsView } from "@/features/owner/settings";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Pengaturan sistem (UC-O-25) — kebijakan global UMKM tanpa menyentuh kode.
 *
 * SATU sumber, satu Suspense: seluruh baris datang dari satu endpoint, dan memecahnya
 * per kategori hanya akan memajang tiga potret waktu yang bisa berselisih.
 */
export default async function OwnerSettingsPage() {
  const user = await requirePermissionPage(permissionForRoute("/owner/settings"));
  const canManage = hasPermission(user, PERMISSIONS.SETTINGS_MANAGE);

  return (
    <>
      <PageHeader title="Pengaturan" notificationSlot={<NotificationSlot />} />

      <div className="p-4 lg:p-6">
        <Suspense fallback={<SettingsSkeleton />}>
          <SettingsData canManage={canManage} />
        </Suspense>
      </div>
    </>
  );
}

async function SettingsData({ canManage }: { canManage: boolean }) {
  const settings = await listSystemSettingsView();
  if (!settings.ok) return <LoadError failure={settings} />;

  return <SettingsView settings={settings.data} canManage={canManage} />;
}
