import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  MovementsSkeleton,
  MovementsView,
  listLocationsView,
  listMovementsView,
  parseMovementQuery,
  type MovementQuery,
} from "@/features/warehouse/stock/movements";
import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";
import { parsePanel } from "@/shared/lib/panel-params";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Pergerakan stok (§5.2) — riwayat SETIAP perubahan saldo, dan satu-satunya tempat
 * mutasi tanpa dokumen bisa dicatat.
 *
 * Layar ini bersama `/warehouse/stock/opnames` melunasi TECH_DEBT T-17: sebelumnya van
 * yang sudah dimuat tidak bisa dikosongkan lewat UI mana pun, sehingga
 * `POST /trips/{id}/close` menolak selamanya dan alur trip buntu di langkah terakhirnya.
 *
 * Membaca daftar butuh `stock:view`; MENCATAT butuh `stock:movement` yang terpisah —
 * gudang boleh melihat riwayat tanpa berhak mengubah saldo, jadi tombolnya digating
 * sendiri alih-alih ikut izin halaman.
 */
export default async function StockMovementsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/warehouse/stock/movements"));
  const sp = await searchParams;
  const query = parseMovementQuery(sp);
  const panelOpen = parsePanel(sp).mode === "new";
  const canCreate = hasPermission(user, PERMISSIONS.STOCK_MOVEMENT);

  return (
    <>
      <PageHeader
        title="Pergerakan Stok"
        subtitle="Riwayat perubahan saldo, dan pencatatan mutasi manual"
      />
      <div className="p-4 lg:p-6">
        <Suspense
          key={`${query.locationId}|${query.refType}|${query.dateFrom}|${query.dateTo}|${query.page}`}
          fallback={<MovementsSkeleton />}
        >
          <MovementsData query={query} panelOpen={panelOpen} canCreate={canCreate} />
        </Suspense>
      </div>
    </>
  );
}

/**
 * Daftar dan lokasi dimuat BERSAMAAN — keduanya tidak saling bergantung, dan lokasi
 * dibutuhkan baik oleh filter maupun oleh penerjemahan id→nama pada tiap baris.
 *
 * Kegagalan lokasi TIDAK menjatuhkan layar: daftar mutasi tetap dirender, hanya nama
 * lokasinya yang jatuh ke "Lokasi lain". Yang sebaliknya tidak berlaku — tanpa daftar
 * mutasi, layar ini tidak punya isi sama sekali.
 */
async function MovementsData({
  query,
  panelOpen,
  canCreate,
}: {
  query: MovementQuery;
  panelOpen: boolean;
  canCreate: boolean;
}) {
  const [movements, locations] = await Promise.all([
    listMovementsView(query),
    listLocationsView(),
  ]);

  if (!movements.ok) return <LoadError failure={movements} />;

  return (
    <MovementsView
      movements={movements.data.content}
      metadata={movements.data.metadata}
      query={query}
      locations={locations.ok ? locations.data : []}
      panelOpen={panelOpen}
      canCreate={canCreate}
    />
  );
}
