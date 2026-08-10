import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function OwnerRefundsPage() {
  await requirePermissionPage(permissionForRoute("/owner/refunds"));

  return (
    <>
      <PageHeader title="Refund" notificationSlot={<NotificationSlot />} />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Refund"
          note="Persetujuan dan penolakan refund (§11). FR-REFUND berada di luar cakupan MVP 1 (PRD §12.3) — dikerjakan pasca-penelitian."
          pendingBackend
        />
      </div>
    </>
  );
}
