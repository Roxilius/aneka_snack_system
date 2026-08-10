import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function StockOpnamesPage() {
  await requirePermissionPage(permissionForRoute("/warehouse/stock/opnames"));

  return (
    <>
      <PageHeader title="Opname" />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Opname"
          note="Pencacahan fisik beserta selisihnya, untuk gudang maupun van (§5.4). Endpoint sudah tersedia di modul stock."
        />
      </div>
    </>
  );
}
