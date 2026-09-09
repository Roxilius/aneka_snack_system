import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PERMISSIONS } from "@anekasnack/constants";
import { LiveMonitorView, TripDetailSkeleton, getTripMonitorView } from "@/features/owner/trips";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Pemantauan trip berjalan (UC-O-18b). URL-first: `params` = Promise (Next 16, di-await).
 *
 * **Satu sumber, satu Suspense** — kebalikan halaman detail trip yang merakit enam slot
 * terpisah. Layar ini menyegar dirinya sendiri tiap 30 detik, dan enam sumber yang
 * disegarkan sendiri-sendiri akan memajang peta, rekap, dan lini masa dari tiga potret
 * waktu yang berbeda; `serverTime` yang jadi dasar hitungan umur data lalu hanya berlaku
 * untuk salah satunya.
 */
export default async function TripLiveMonitorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermissionPage(
    permissionForRoute("/owner/trips/[id]/live-monitor"),
  );
  const { id } = await params;

  /**
   * Nilai uang digating `invoice:read` TERSENDIRI, sama seperti kartu dokumen di halaman
   * detail kunjungan. Bagian uangnya DIHILANGKAN, bukan dikosongkan — kartu permanen
   * kosong terbaca rusak sekaligus mengiklankan angka yang bukan hak pengguna itu.
   */
  const canReadMoney = hasPermission(user, PERMISSIONS.INVOICE_READ);
  /** Tautan "lihat kunjungan lainnya" hanya ditawarkan kepada pemegang `activity:read` —
   *  tautan yang pasti berakhir di `/403` bukan tautan yang layak ditawarkan. */
  const activitiesHref = hasPermission(user, PERMISSIONS.ACTIVITY_READ)
    ? `/owner/trips/${id}/activities`
    : null;

  return (
    <>
      <PageHeader title="Pantau Trip" notificationSlot={<NotificationSlot />} />
      <div className="p-4 lg:p-6">
        <Suspense fallback={<TripDetailSkeleton />}>
          <MonitorSection
            tripId={id}
            canReadMoney={canReadMoney}
            activitiesHref={activitiesHref}
          />
        </Suspense>
      </div>
    </>
  );
}

async function MonitorSection({
  tripId,
  canReadMoney,
  activitiesHref,
}: {
  tripId: string;
  canReadMoney: boolean;
  activitiesHref: string | null;
}) {
  const result = await getTripMonitorView(tripId);
  if (!result.ok) {
    // 404 dibedakan dari gagal-muat: trip yang tidak ada memang halaman yang tidak ada,
    // sedangkan server rusak layak menawarkan "coba lagi" (pola halaman detail trip).
    if (result.status === 404) notFound();
    return <LoadError failure={result} />;
  }

  return (
    <LiveMonitorView
      monitor={result.data}
      canReadMoney={canReadMoney}
      activitiesHref={activitiesHref}
    />
  );
}
