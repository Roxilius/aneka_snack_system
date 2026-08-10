import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";
import { permissionForRoute } from "@/shared/nav/route-permissions";

export default async function StockBalancesPage() {
  await requirePermissionPage(permissionForRoute("/warehouse/stock/balances"));

  return (
    <>
      <PageHeader title="Saldo Stok" />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Saldo Stok"
          note="Saldo per lokasi dan kondisi barang, termasuk peringatan stok menipis (§5.3). Endpoint sudah tersedia di modul stock."
        />
      </div>
    </>
  );
}
