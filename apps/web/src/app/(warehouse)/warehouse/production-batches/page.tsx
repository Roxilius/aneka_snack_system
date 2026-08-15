import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  BatchesSkeleton,
  BatchesView,
  listBatchesView,
  listWarehousesView,
  parseBatchQuery,
  type BatchQuery,
} from "@/features/warehouse/production-batches";
import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";
import { parsePanel } from "@/shared/lib/panel-params";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Batch produksi (§5.1) — langkah PERTAMA rantai produksi → trip → jual → tutup trip.
 *
 * Sebelum layar ini ada, stok hanya bisa masuk lewat "Barang masuk" di layar mutasi:
 * jalur penyesuaian manual tanpa kode batch maupun kedaluwarsa, sehingga barang di rak
 * tak punya penanda yang bisa dicocokkan ke dokumennya.
 *
 * Membaca daftar butuh `stock:view`; MENCATAT butuh `production_batch:create` yang
 * terpisah — keluarganya sendiri sejak V003 §9.11.
 */
export default async function ProductionBatchesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/warehouse/production-batches"));
  const sp = await searchParams;
  const query = parseBatchQuery(sp);
  const panelOpen = parsePanel(sp).mode === "new";
  const canCreate = hasPermission(user, PERMISSIONS.PRODUCTION_BATCH_CREATE);

  return (
    <>
      <PageHeader
        title="Batch Produksi"
        subtitle="Hasil produksi yang masuk ke gudang, beserta kode batch dan kedaluwarsanya"
      />
      <div className="p-4 lg:p-6">
        <Suspense
          key={`${query.dateFrom}|${query.dateTo}|${query.page}`}
          fallback={<BatchesSkeleton />}
        >
          <BatchesData query={query} panelOpen={panelOpen} canCreate={canCreate} />
        </Suspense>
      </div>
    </>
  );
}

/**
 * Daftar dan gudang dimuat BERSAMAAN. Kegagalan daftar gudang tidak menjatuhkan layar —
 * hanya panelnya yang kehilangan pilihan; sebaliknya tanpa daftar batch layar ini tak
 * punya isi sama sekali.
 */
async function BatchesData({
  query,
  panelOpen,
  canCreate,
}: {
  query: BatchQuery;
  panelOpen: boolean;
  canCreate: boolean;
}) {
  const [batches, warehouses] = await Promise.all([
    listBatchesView(query),
    listWarehousesView(),
  ]);

  if (!batches.ok) return <LoadError failure={batches} />;

  return (
    <BatchesView
      batches={batches.data.content}
      metadata={batches.data.metadata}
      query={query}
      warehouses={warehouses.ok ? warehouses.data : []}
      panelOpen={panelOpen}
      canCreate={canCreate}
    />
  );
}
