import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function OwnerReportsPage() {
  await requirePermissionPage(permissionForRoute("/owner/reports"));

  return (
    <>
      <PageHeader title="Laporan" notificationSlot={<NotificationSlot />} />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Laporan"
          note="Laporan inventori, penjualan, aktivitas, dan aging piutang beserta ekspor PDF/Excel. Modul reporting backend baru sampai tahap entity."
          pendingBackend
        />
      </div>
    </>
  );
}
