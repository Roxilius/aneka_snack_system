import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function WarehouseCargoPage() {
  await requirePermissionPage(permissionForRoute("/warehouse/cargo"));

  return (
    <>
      <PageHeader title="Cargo" />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Cargo"
          note="Pengiriman cargo ke loket beserta packing list dan pengambilannya oleh sales (§6.2). Modul trip backend baru sampai tahap entity."
          pendingBackend
        />
      </div>
    </>
  );
}
