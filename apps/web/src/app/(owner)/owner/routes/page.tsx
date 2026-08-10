import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  RoutesSkeleton,
  RoutesView,
  listRoutesView,
  parseRouteQuery,
  parseRoutesPanel,
  type RouteQuery,
  type RoutesPanel,
} from "@/features/owner/routes";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

interface RoutesPagePermissions {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

/**
 * Daftar rute (§4.7). URL-first: `searchParams` = Promise (Next 16, di-await).
 *
 * Barisnya ADALAH tautan ke halaman detail — seperti Harga Outlet, dan berbeda dari
 * Outlet & Produk: di sini detail memang punya isi sendiri (penyusun urutan kunjungan)
 * yang tidak muat di panel geser. Panel di layar ini hanya menyunting identitas.
 */
export default async function OwnerRoutesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/routes"));

  const sp = await searchParams;
  const query = parseRouteQuery(sp);
  const panel = parseRoutesPanel(sp);

  const permissions: RoutesPagePermissions = {
    canCreate: hasPermission(user, PERMISSIONS.ROUTE_CREATE),
    canUpdate: hasPermission(user, PERMISSIONS.ROUTE_UPDATE),
    canDelete: hasPermission(user, PERMISSIONS.ROUTE_DELETE),
  };

  return (
    <>
      <PageHeader
        title="Rute"
        subtitle="Urutan outlet yang disinggahi satu perjalanan van"
        notificationSlot={<NotificationSlot />}
      />
      <div className="p-4 lg:p-6">
        {/*
          `key` berisi seluruh query supaya kerangka muncul di SETIAP perubahan pencarian.
          Keadaan panel sengaja TIDAK ikut: membuka panel tak boleh memuat ulang daftar.
        */}
        <Suspense key={`${query.search}|${query.page}`} fallback={<RoutesSkeleton />}>
          <RoutesData query={query} panel={panel} permissions={permissions} />
        </Suspense>
      </div>
    </>
  );
}

async function RoutesData({
  query,
  panel,
  permissions,
}: {
  query: RouteQuery;
  panel: RoutesPanel;
  permissions: RoutesPagePermissions;
}) {
  const routes = await listRoutesView(query);
  if (!routes.ok) return <LoadError failure={routes} />;

  return (
    <RoutesView
      routes={routes.data.content}
      metadata={routes.data.metadata}
      query={query}
      panel={panel}
      permissions={permissions}
    />
  );
}
