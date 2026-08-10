import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function OwnerReceivablesPage() {
  await requirePermissionPage(permissionForRoute("/owner/receivables"));

  return (
    <>
      <PageHeader title="Piutang" notificationSlot={<NotificationSlot />} />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Piutang"
          note="Piutang per outlet, aging, dan saldo kredit pelanggan (§13). View database `receivables` sudah ada (V004); endpoint pembacanya menunggu modul sales."
          pendingBackend
        />
      </div>
    </>
  );
}
