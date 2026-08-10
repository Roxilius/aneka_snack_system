import { PageHeader } from "@/shared/ui/page-header";
import { UnderConstruction } from "@/shared/ui/under-construction";

/**
 * Dashboard gudang (§14.2, 🔶). Tanpa guard per-halaman: permission-nya sama persis dengan
 * yang sudah dijaga layout `(warehouse)` — memanggilnya lagi di sini hanya mengulang.
 */
export default function WarehouseDashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard Gudang" />

      <div className="p-4 lg:p-6">
        <UnderConstruction
          title="Dashboard Gudang"
          note="Ringkasan stok, produksi, dan antrian gudang. Modul reporting backend baru sampai tahap entity."
          pendingBackend
        />
      </div>
    </>
  );
}
