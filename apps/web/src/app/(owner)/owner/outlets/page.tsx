import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  OutletsSkeleton,
  OutletsView,
  countPendingOutletsView,
  getProvinceView,
  listOutletsView,
  parseOutletPanel,
  parseOutletQuery,
  type OutletPanel,
  type OutletQuery,
} from "@/features/owner/outlets";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

interface OutletsPagePermissions {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canReadPriceCodes: boolean;
}

/**
 * Daftar outlet (F-05 · §4.5). URL-first: `searchParams` = Promise (Next 16, di-await).
 *
 * Yang membedakannya dari Produk & Kategori: outlet punya ALUR PERSETUJUAN. Sales
 * mendaftarkan dari lapangan, statusnya lahir PENDING_APPROVAL, dan owner yang
 * menyetujui — layar ini membuat pekerjaan itu terlihat lewat banner antrean, bukan
 * menyembunyikannya di tab yang harus diingat sendiri.
 *
 * `/owner/outlets/[id]` SENGAJA tidak dibuat; alasannya di `outlets-table.tsx`.
 */
export default async function OwnerOutletsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/outlets"));

  const sp = await searchParams;
  const query = parseOutletQuery(sp);
  const panel = parseOutletPanel(sp);

  const permissions: OutletsPagePermissions = {
    canCreate: hasPermission(user, PERMISSIONS.OUTLET_CREATE),
    canUpdate: hasPermission(user, PERMISSIONS.OUTLET_UPDATE),
    canDelete: hasPermission(user, PERMISSIONS.OUTLET_DELETE),
    canApprove: hasPermission(user, PERMISSIONS.OUTLET_APPROVE),
    // Keluarga izin TERSENDIRI: warehouse boleh menyunting outlet tapi tidak boleh
    // melihat—apalagi mengubah—daftar harga (V002).
    canReadPriceCodes: hasPermission(user, PERMISSIONS.PRICE_CODE_READ),
  };

  return (
    <>
      <PageHeader
        title="Outlet"
        subtitle="Toko pelanggan dan antrean persetujuannya"
        notificationSlot={<NotificationSlot />}
      />
      <div className="p-4 lg:p-6">
        {/*
          `key` berisi seluruh query supaya kerangka muncul di SETIAP perubahan filter.
          Keadaan panel sengaja TIDAK ikut: membuka panel tak boleh memuat ulang daftar.
        */}
        <Suspense
          key={`${query.search}|${query.provinceId}|${query.status}|${query.page}`}
          fallback={<OutletsSkeleton />}
        >
          <OutletsData query={query} panel={panel} permissions={permissions} />
        </Suspense>
      </div>
    </>
  );
}

async function OutletsData({
  query,
  panel,
  permissions,
}: {
  query: OutletQuery;
  panel: OutletPanel;
  permissions: OutletsPagePermissions;
}) {
  /**
   * Tiga permintaan paralel, dan dua di antaranya boleh gagal sendiri-sendiri:
   * - antrean hanya diminta bila pengguna memegang `outlet:approve` — endpointnya
   *   dijaga izin itu, jadi memanggilnya tanpa izin hanya menghasilkan 403 yang berisik;
   * - label provinsi hanya diminta bila filternya memang sedang aktif.
   */
  const [outlets, pending, province] = await Promise.all([
    listOutletsView(query),
    permissions.canApprove ? countPendingOutletsView() : Promise.resolve(null),
    query.provinceId ? getProvinceView(query.provinceId) : Promise.resolve(null),
  ]);

  if (!outlets.ok) return <LoadError failure={outlets} />;

  return (
    <OutletsView
      outlets={outlets.data.content}
      metadata={outlets.data.metadata}
      query={query}
      panel={panel}
      permissions={permissions}
      /**
       * Antrean yang gagal dihitung TIDAK menggagalkan daftar: bannernya absen, tapi
       * seluruh outlet tetap terbaca. `null` = bukan urusan pengguna ini.
       */
      pendingCount={pending?.ok ? pending.data : null}
      selectedProvince={
        province?.ok ? { value: province.data.id, label: province.data.name } : undefined
      }
    />
  );
}
