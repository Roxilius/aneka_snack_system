import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  OpnamesSkeleton,
  OpnamesView,
  listLocationsView,
  listOpnamesView,
  listRunningTripsView,
} from "@/features/warehouse/stock/opnames";
import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";
import { parsePanel } from "@/shared/lib/panel-params";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Stock opname (§5.4) — mencocokkan catatan sistem dengan barang yang benar-benar ada.
 *
 * Bersama `/warehouse/stock/movements`, layar ini melunasi TECH_DEBT T-17: opname VAN
 * akhir trip adalah langkah sah yang mengosongkan van, dan `POST /trips/{id}/close`
 * menolak selama van belum nol. Sebelum keduanya ada, alur trip buntu di langkah
 * terakhirnya — begitu van dimuat, tripnya tak akan pernah bisa ditutup lewat UI.
 *
 * Membaca butuh `stock:view`; MENCATAT butuh `stock:opname` yang terpisah.
 */
export default async function StockOpnamesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/warehouse/stock/opnames"));
  const sp = await searchParams;
  const rawPage = Number.parseInt(
    Array.isArray(sp.page) ? (sp.page[0] ?? "") : (sp.page ?? ""),
    10,
  );
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0;
  const panelOpen = parsePanel(sp).mode === "new";
  const canCreate = hasPermission(user, PERMISSIONS.STOCK_OPNAME);

  return (
    <>
      <PageHeader
        title="Stock Opname"
        subtitle="Hitung fisik gudang dan van, beserta koreksi yang diterbitkannya"
      />
      <div className="p-4 lg:p-6">
        <Suspense key={page} fallback={<OpnamesSkeleton />}>
          <OpnamesData page={page} panelOpen={panelOpen} canCreate={canCreate} />
        </Suspense>
      </div>
    </>
  );
}

/**
 * Tiga sumber dimuat BERSAMAAN, dan hanya kegagalan daftar opname yang menjatuhkan layar.
 *
 * Lokasi & trip berjalan hanya dibutuhkan panel; bila salah satunya gagal, daftar tetap
 * bisa dibaca dan pilihannya yang kosong. Trip hanya diminta saat panel benar-benar
 * dibuka — `GET /trips` tidak dibutuhkan siapa pun yang cuma membaca riwayat, dan
 * memintanya di setiap kunjungan berarti membayar permintaan yang 90% tak terpakai.
 */
async function OpnamesData({
  page,
  panelOpen,
  canCreate,
}: {
  page: number;
  panelOpen: boolean;
  canCreate: boolean;
}) {
  const [opnames, locations, trips] = await Promise.all([
    listOpnamesView(page),
    listLocationsView(),
    panelOpen ? listRunningTripsView() : Promise.resolve(null),
  ]);

  if (!opnames.ok) return <LoadError failure={opnames} />;

  return (
    <OpnamesView
      opnames={opnames.data.content}
      metadata={opnames.data.metadata}
      page={page}
      locations={locations.ok ? locations.data : []}
      runningTrips={trips?.ok ? trips.data.content : []}
      panelOpen={panelOpen}
      canCreate={canCreate}
    />
  );
}
