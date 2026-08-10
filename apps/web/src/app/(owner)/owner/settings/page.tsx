import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function OwnerSettingsPage() {
  await requirePermissionPage(permissionForRoute("/owner/settings"));

  return (
    <>
      <PageHeader title="Pengaturan" notificationSlot={<NotificationSlot />} />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Pengaturan"
          note="Identitas UMKM, nilai bawaan operasional, dan lebar kertas struk (58mm / 80mm). Baris seed-nya sudah ada di system_settings (V002); endpoint pembacanya menunggu modul reporting."
          pendingBackend
        />
      </div>
    </>
  );
}
