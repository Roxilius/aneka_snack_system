import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  WarehouseTripsSkeleton,
  WarehouseTripsView,
  listTripsView,
} from "@/features/warehouse/trips";
import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";
import { parseTripQuery, type TripQuery } from "@/shared/lib/trip-params";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Daftar trip GUDANG — pintu masuk muat van (§6.1).
 *
 * Ada karena gudang tak punya `trip:create`: tanpa layar ini (dan tanpa `trip:read`,
 * V003 §9.11) ia tak punya satu pun cara sah memilih trip mana yang mau dimuat, dan
 * `/warehouse/trips/[id]/van-loadings` hanya bisa dicapai dengan mengetik URL.
 *
 * Bakunya tab **Direncanakan** — muat van adalah pekerjaan H-1.
 */
export default async function WarehouseTripsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/warehouse/trips"));
  const sp = await searchParams;
  const query = parseTripQuery(sp, "planned");
  const canCreateVanLoading = hasPermission(user, PERMISSIONS.VAN_LOADING_CREATE);

  return (
    <>
      <PageHeader title="Trip" subtitle="Pilih trip yang vannya perlu dimuat" />
      <div className="p-4 lg:p-6">
        <Suspense key={`${query.status}|${query.page}`} fallback={<WarehouseTripsSkeleton />}>
          <TripsData query={query} canCreateVanLoading={canCreateVanLoading} />
        </Suspense>
      </div>
    </>
  );
}

async function TripsData({
  query,
  canCreateVanLoading,
}: {
  query: TripQuery;
  canCreateVanLoading: boolean;
}) {
  const trips = await listTripsView(query);
  if (!trips.ok) return <LoadError failure={trips} />;

  return (
    <WarehouseTripsView
      trips={trips.data.content}
      metadata={trips.data.metadata}
      query={query}
      canCreateVanLoading={canCreateVanLoading}
    />
  );
}
