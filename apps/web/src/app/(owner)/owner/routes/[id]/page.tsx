import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  RouteDetailSkeleton,
  RouteOutletEditor,
  getRouteView,
} from "@/features/owner/routes";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Detail rute (§4.7) — penyusun urutan kunjungan.
 *
 * Halaman ini ada, sementara `/owner/outlets/[id]` sempat tidak, karena isinya memang
 * milik halaman ini sendiri: belasan outlet yang dinaik-turunkan sebagai satu draf lalu
 * disimpan sekali. Menaruhnya di panel geser berarti menyusun rute lewat lubang selebar
 * 440px, dan bar aksi lengketnya tidak punya tempat.
 */
export default async function RouteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/routes/[id]"));
  const { id } = await params;

  const canUpdate = hasPermission(user, PERMISSIONS.ROUTE_UPDATE);

  return (
    <>
      <PageHeader title="Rute" notificationSlot={<NotificationSlot />} />
      <div className="p-4 lg:p-6">
        <Suspense fallback={<RouteDetailSkeleton />}>
          <RouteData id={id} canUpdate={canUpdate} />
        </Suspense>
      </div>
    </>
  );
}

async function RouteData({ id, canUpdate }: { id: string; canUpdate: boolean }) {
  /**
   * Satu sumber, dan ia WAJIB berhasil — tidak seperti kartu-kartu di detail outlet:
   * susunan yang tidak lengkap membuat Simpan MENGELUARKAN outlet yang tidak ikut
   * termuat, karena `POST /{id}/outlets` mengganti seluruh susunan. Lebih baik layar
   * gagal dengan jujur.
   */
  const route = await getRouteView(id);
  if (!route.ok) return <LoadError failure={route} />;

  return <RouteOutletEditor route={route.data} canUpdate={canUpdate} />;
}
