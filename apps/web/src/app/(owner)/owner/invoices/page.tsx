import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Rute ini sengaja TIDAK ada di `nav-config` — pintunya hanya tautan "lihat semua" pada
 * panel invoice di dashboard owner. Halamannya tetap dibuat supaya tautan itu tidak 404,
 * dan permission-nya didaftarkan di `UNLISTED_ROUTE_PERMISSIONS`.
 */
export default async function OwnerInvoicesPage() {
  await requirePermissionPage(permissionForRoute("/owner/invoices"));

  return (
    <>
      <PageHeader title="Invoice" notificationSlot={<NotificationSlot />} />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Invoice"
          note="Daftar invoice beserta status pelunasannya (§8). Modul sales backend baru sampai tahap entity."
          pendingBackend
        />
      </div>
    </>
  );
}
