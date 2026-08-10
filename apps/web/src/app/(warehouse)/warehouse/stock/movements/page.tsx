import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function StockMovementsPage() {
  await requirePermissionPage(permissionForRoute("/warehouse/stock/movements"));

  return (
    <>
      <PageHeader title="Pergerakan Stok" />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Pergerakan Stok"
          note="Riwayat masuk, keluar, transfer, dan penyesuaian stok (§5.2). Endpoint sudah tersedia di modul stock."
        />
      </div>
    </>
  );
}
