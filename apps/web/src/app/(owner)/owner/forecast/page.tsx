import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function OwnerForecastPage() {
  await requirePermissionPage(permissionForRoute("/owner/forecast"));

  return (
    <>
      <PageHeader title="Forecast" notificationSlot={<NotificationSlot />} />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Forecast"
          note="Perkiraan kebutuhan produk berbasis rata-rata bergerak (§14.2). FR-FCST berada di luar cakupan MVP 1 (PRD §12.3)."
          pendingBackend
        />
      </div>
    </>
  );
}
