import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  TopupInboxView,
  TopupSkeleton,
  countPendingTopupsView,
  listTopupRequestsView,
} from "@/features/warehouse/topup";
import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

const firstOf = (raw: string | string[] | undefined): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

/**
 * Kotak masuk top-up (§6.3). URL-first: `searchParams` = Promise (Next 16, di-await).
 *
 * Dijaga `topup:read`, BUKAN `stock:movement` seperti sebelumnya — layar ini dilayani
 * `GET /topup-requests` yang memang dijaga izin itu.
 *
 * **Kotak masuk, bukan daftar**: pekerjaan yang menunggu didatangkan lewat banner, bukan
 * disembunyikan di tab yang harus diingat sendiri. Permintaan yang menggantung berarti
 * sales berdiri di lapangan dengan van menipis.
 */
export default async function TopupRequestsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/warehouse/topup-requests"));
  const sp = await searchParams;
  const page = Math.max(0, Number.parseInt(firstOf(sp.page), 10) || 0);

  const canFulfill = hasPermission(user, PERMISSIONS.TOPUP_FULFILL);
  const canCreateCargo = hasPermission(user, PERMISSIONS.CARGO_CREATE);

  return (
    <>
      <PageHeader
        title="Top-up Inbox"
        subtitle="Permintaan tambahan stok dari sales di lapangan"
      />
      <div className="p-4 lg:p-6">
        <Suspense key={page} fallback={<TopupSkeleton />}>
          <TopupData page={page} canFulfill={canFulfill} canCreateCargo={canCreateCargo} />
        </Suspense>
      </div>
    </>
  );
}

async function TopupData({
  page,
  canFulfill,
  canCreateCargo,
}: {
  page: number;
  canFulfill: boolean;
  canCreateCargo: boolean;
}) {
  const [requests, pendingCount] = await Promise.all([
    listTopupRequestsView(page),
    countPendingTopupsView(),
  ]);

  if (!requests.ok) return <LoadError failure={requests} />;

  return (
    <TopupInboxView
      requests={requests.data.content}
      metadata={requests.data.metadata}
      /**
       * Antrean yang gagal dihitung TIDAK menggagalkan daftar: bannernya absen, tapi
       * seluruh permintaan tetap terbaca.
       */
      pendingCount={pendingCount.ok ? pendingCount.data : null}
      canFulfill={canFulfill}
      canCreateCargo={canCreateCargo}
    />
  );
}
