import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function ProductionBatchesPage() {
  await requirePermissionPage(permissionForRoute("/warehouse/production-batches"));

  return (
    <>
      <PageHeader title="Batch Produksi" />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Batch Produksi"
          note="Pencatatan hasil produksi yang menambah stok gudang (§5.1). Endpoint sudah tersedia di modul stock."
        />
      </div>
    </>
  );
}
