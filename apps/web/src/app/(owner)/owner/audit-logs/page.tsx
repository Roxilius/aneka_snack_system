import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function OwnerAuditLogsPage() {
  await requirePermissionPage(permissionForRoute("/owner/audit-logs"));

  return (
    <>
      <PageHeader title="Audit Log" notificationSlot={<NotificationSlot />} />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Audit Log"
          note="Jejak perubahan data dengan retensi 12 bulan (job pembersih sudah ada di V005). FR-AUDIT berada di luar cakupan MVP 1 (PRD §12.3)."
          pendingBackend
        />
      </div>
    </>
  );
}
