import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  OutletsSkeleton,
  OutletsView,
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
  canReadPriceCodes: boolean;
}

/**
 * Daftar outlet (F-05 · §4.5). URL-first: `searchParams` = Promise (Next 16, di-await).
 *
 * Alur PERSETUJUAN outlet DICABUT 2 Sep 2026 — bersamanya hilang banner antrean, tab
 * "Menunggu", dan aksi Setujui. Outlet yang didaftarkan sales dari lapangan lahir
 * langsung `ACTIVE`: koordinasinya sudah terjadi di luar sistem (telepon ke owner)
 * sebelum formnya dibuka, dan gerbang persetujuan hanya menahan sales di daerah yang
 * justru tak punya sinyal untuk memintanya. Outlet keliru dibereskan lewat Ubah,
 * Nonaktifkan, atau Hapus yang sudah ada.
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
   * Dua permintaan paralel; label provinsi hanya diminta bila filternya memang sedang
   * aktif, dan kegagalannya tidak menggagalkan daftar.
   */
  const [outlets, province] = await Promise.all([
    listOutletsView(query),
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
      selectedProvince={
        province?.ok ? { value: province.data.id, label: province.data.name } : undefined
      }
    />
  );
}
