import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function OwnerTripsPage() {
  await requirePermissionPage(permissionForRoute("/owner/trips"));

  return (
    <>
      <PageHeader title="Trip" notificationSlot={<NotificationSlot />} />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Trip"
          note="Perencanaan trip, pemantauan berjalan, dan penutupan dengan verifikasi setoran (§6). Modul trip backend baru sampai tahap entity."
          pendingBackend
        />
      </div>
    </>
  );
}
