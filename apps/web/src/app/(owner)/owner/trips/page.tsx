import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  TripsSkeleton,
  TripsView,
  listTripsView,
  listVanLocationsView,
  parseTripPanel,
  parseTripQuery,
  type TripPanel,
  type TripQuery,
  type TripsPermissions,
} from "@/features/owner/trips";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Daftar trip (§6.1). URL-first: `searchParams` = Promise (Next 16, di-await).
 *
 * Halaman dijaga `trip:read`, TOMBOL "Buat trip" dijaga `trip:create` — dua izin yang
 * berbeda sejak V003 §9.11, dan gudang memegang yang pertama saja. Pola yang sama sudah
 * dipakai `/owner/routes/[id]`: terbuka bagi pembaca, menyunting menuntut izin lain.
 *
 * Yang membedakannya dari layar master data: trip punya AKIBAT. Statusnya berpindah ke
 * Berjalan karena gudang memuat vannya, bukan karena ada yang menekan tombol — jadi
 * tidak ada aksi "Mulai trip" di mana pun.
 */
export default async function OwnerTripsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/trips"));

  const sp = await searchParams;
  const query = parseTripQuery(sp);
  const panel = parseTripPanel(sp);

  const permissions: TripsPermissions = {
    canCreate: hasPermission(user, PERMISSIONS.TRIP_CREATE),
    canClose: hasPermission(user, PERMISSIONS.TRIP_CLOSE),
    // `van_loading:create` — keluarga izin GUDANG (V003 §9.11). Owner memilikinya karena
    // owner memegang semua izin, tapi keduanya sengaja tidak disamakan.
    canLoadVan: hasPermission(user, PERMISSIONS.VAN_LOADING_CREATE),
  };

  return (
    <>
      <PageHeader
        title="Trip"
        subtitle="Penjadwalan sales berkeliling rute, beserta penutupannya"
        notificationSlot={<NotificationSlot />}
      />
      <div className="p-4 lg:p-6">
        {/*
          `key` berisi seluruh query supaya kerangka muncul di SETIAP perubahan filter.
          Keadaan panel sengaja TIDAK ikut: membuka panel tak boleh memuat ulang daftar.
        */}
        <Suspense key={`${query.salesUserId}|${query.status}|${query.page}`} fallback={<TripsSkeleton />}>
          <TripsData query={query} panel={panel} permissions={permissions} />
        </Suspense>
      </div>
    </>
  );
}

async function TripsData({
  query,
  panel,
  permissions,
}: {
  query: TripQuery;
  panel: TripPanel;
  permissions: TripsPermissions;
}) {
  /**
   * Dua permintaan paralel. Daftar van hanya diminta bila pengguna memang bisa membuat
   * trip — endpointnya dijaga `stock:view`, dan memanggilnya untuk pengguna yang tak
   * akan pernah membuka panel hanya menambah satu permintaan tiap kali daftar dibuka.
   */
  const [trips, vanLocations] = await Promise.all([
    listTripsView(query),
    permissions.canCreate ? listVanLocationsView() : Promise.resolve(null),
  ]);

  if (!trips.ok) return <LoadError failure={trips} />;

  /**
   * Label sales yang sedang difilter diambil dari BARIS yang tampil — §4.1 tidak punya
   * `GET /users/{id}`, jadi tak ada cara memuat satu nama tanpa menarik satu halaman
   * pengguna. Bila hasilnya kosong (filter yang tak menghasilkan apa pun), combobox
   * kembali menampilkan placeholder-nya alih-alih memajang UUID.
   */
  const selectedSales = query.salesUserId
    ? trips.data.content
        .filter((t) => t.salesUserId === query.salesUserId && t.salesUserName)
        .map((t) => ({ value: t.salesUserId, label: t.salesUserName as string }))[0]
    : undefined;

  return (
    <TripsView
      trips={trips.data.content}
      metadata={trips.data.metadata}
      query={query}
      panel={panel}
      permissions={permissions}
      /**
       * Daftar van yang gagal dimuat TIDAK menggagalkan daftar trip: panel Buat trip
       * memperingatkan sendiri bahwa belum ada armada, dan seluruh trip tetap terbaca.
       */
      vanLocations={vanLocations?.ok ? vanLocations.data : []}
      selectedSales={selectedSales}
    />
  );
}
