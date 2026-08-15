import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PERMISSIONS } from "@anekasnack/constants";
import type { TripStatus } from "@anekasnack/types";
import {
  TripActivityCard,
  TripCardSkeleton,
  TripCargoCard,
  TripDetailActions,
  TripDetailHeader,
  TripExpenseCard,
  TripKpiRow,
  TripVanCard,
  listTripActivitiesView,
  listTripCargoView,
  listTripExpensesView,
  listTripTitipsView,
  listVanLoadingsView,
  listVanStockView,
  getTripView,
  TripTitipCard,
  type TripDetailPermissions,
} from "@/features/owner/trips";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Detail trip (§6.1). URL-first: `params` = Promise (Next 16, di-await).
 *
 * **Tiga kartu dirakit dalam Suspense TERPISAH**, mengikuti aturan `owner/outlets/[id]`:
 * - kartu yang **gagal dimuat** tetap dirender dengan "—" (hilangnya kartu terbaca
 *   sebagai "trip ini tidak punya biaya", yang berbeda dari "tidak diketahui");
 * - kartu yang **tak boleh dilihat** dihilangkan sama sekali — kartu permanen kosong
 *   sekaligus mengiklankan angka yang bukan hak pengguna itu.
 *
 * Header + KPI TIDAK ikut Suspense terpisah: keduanya berasal dari `GET /trips/{id}`
 * yang sama, dan halaman tanpa header bukan halaman yang bisa dibaca.
 */
export default async function TripDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermissionPage(permissionForRoute("/owner/trips/[id]"));
  const { id } = await params;

  const permissions: TripDetailPermissions = {
    canClose: hasPermission(user, PERMISSIONS.TRIP_CLOSE),
    canLoadVan: hasPermission(user, PERMISSIONS.VAN_LOADING_CREATE),
  };

  const trip = await getTripView(id);
  if (!trip.ok) {
    // 404 dibedakan dari gagal-muat: trip yang tidak ada memang halaman yang tidak ada,
    // sedangkan server rusak layak menawarkan "coba lagi".
    if (trip.status === 404) notFound();
    return (
      <>
        <PageHeader title="Trip" notificationSlot={<NotificationSlot />} />
        <div className="p-4 lg:p-6">
          <LoadError failure={trip} />
        </div>
      </>
    );
  }

  const detail = trip.data;
  /** `expense:read` — keluarga izin tersendiri sejak V003 §9.11. */
  const canReadExpenses = hasPermission(user, PERMISSIONS.EXPENSE_READ);
  const canReadTitips = hasPermission(user, PERMISSIONS.TITIP_READ);
  const canReadCargo = hasPermission(user, PERMISSIONS.CARGO_READ);
  /**
   * `stock:view` untuk saldo van, `van_loading:read` untuk riwayat kemasannya (V003
   * §9.11). Keduanya diperiksa TERPISAH: pemegang `stock:view` tanpa `van_loading:read`
   * tetap berhak melihat berapa pcs yang menahan tripnya — yang hilang hanya rincian
   * kardusnya.
   */
  const canReadStock = hasPermission(user, PERMISSIONS.STOCK_VIEW);
  const canReadVanLoadings = hasPermission(user, PERMISSIONS.VAN_LOADING_READ);
  /** `activity:read` — keluarga tersendiri (V003 §9.10), bukan `dashboard:view_owner`. */
  const canReadActivities = hasPermission(user, PERMISSIONS.ACTIVITY_READ);

  return (
    <>
      <PageHeader title="Detail Trip" notificationSlot={<NotificationSlot />} />
      <div className="flex flex-col gap-4 p-4 lg:p-6">
        <TripDetailHeader trip={detail} />
        <TripDetailActions trip={detail} permissions={permissions} />
        <TripKpiRow summary={detail.summary} />

        {/* Isi van dipasang SEBELUM kartu lain, bukan di antaranya: ia menjawab
            "kenapa trip ini belum bisa ditutup", jadi tempatnya berdampingan dengan bar
            aksi Tutup trip di atas. Digating `stock:view` — angka isi van adalah data
            stok, dan kartunya DIHILANGKAN (bukan dikosongkan) bila tak berhak dilihat. */}
        {canReadStock ? (
          <Suspense fallback={<TripCardSkeleton lines={3} />}>
            <VanSection
              tripId={id}
              vanLocationId={detail.vanLocationId}
              tripStatus={detail.status}
              canReadVanLoadings={canReadVanLoadings}
            />
          </Suspense>
        ) : null}

        {/* Lini masa kunjungan (UC-O-18a) — LEBAR PENUH, bukan salah satu dari dua
            kolom di bawah: ia berisi belasan baris berurutan yang dibaca sebagai
            perjalanan, dan memampatkannya ke setengah lebar membuat nama outlet terpotong
            justru pada bagian yang paling dicari. */}
        {canReadActivities ? (
          <Suspense fallback={<TripCardSkeleton lines={5} />}>
            <ActivitySection tripId={id} />
          </Suspense>
        ) : null}

        <div className="grid gap-4 xl:grid-cols-2">
          {canReadExpenses ? (
            <Suspense fallback={<TripCardSkeleton lines={4} />}>
              <ExpenseSection tripId={id} createdTz={detail.createdTz} />
            </Suspense>
          ) : null}

          {canReadTitips ? (
            <Suspense fallback={<TripCardSkeleton />}>
              <TitipSection tripId={id} tripClosed={detail.status === "CLOSED"} />
            </Suspense>
          ) : null}

          {canReadCargo ? (
            <Suspense fallback={<TripCardSkeleton />}>
              <CargoSection tripId={id} />
            </Suspense>
          ) : null}
        </div>
      </div>
    </>
  );
}

/**
 * Isi van + riwayat muatnya. Dimuat BERSAMAAN, dan kegagalan salah satunya tidak
 * menjatuhkan yang lain — kartu merender "—" untuk bagian yang gagal.
 *
 * Riwayat dilewati sepenuhnya tanpa `van_loading:read`: memanggilnya hanya untuk menerima
 * 403 membuang satu permintaan pada setiap pembukaan halaman, dan kartu sudah tahu cara
 * menyembunyikan bagian itu saat `null`.
 */
async function VanSection({
  tripId,
  vanLocationId,
  tripStatus,
  canReadVanLoadings,
}: {
  tripId: string;
  vanLocationId: string;
  tripStatus: TripStatus;
  canReadVanLoadings: boolean;
}) {
  const [stock, loadings] = await Promise.all([
    listVanStockView(vanLocationId),
    canReadVanLoadings ? listVanLoadingsView(tripId) : Promise.resolve(null),
  ]);

  return (
    <TripVanCard
      stock={stock.ok ? stock.data : null}
      loadings={loadings === null ? [] : loadings.ok ? loadings.data : null}
      tripStatus={tripStatus}
    />
  );
}

/**
 * Lini masa kunjungan. Dilingkupi `tripId` — satu-satunya lingkup yang ikut memuat
 * penjualan walk-in (`outlet_id IS NULL`); alasannya di `listTripActivitiesView`.
 */
async function ActivitySection({ tripId }: { tripId: string }) {
  const res = await listTripActivitiesView(tripId);
  return <TripActivityCard activities={res.ok ? res.data.content : null} tripId={tripId} />;
}

async function ExpenseSection({ tripId, createdTz }: { tripId: string; createdTz: string }) {
  const res = await listTripExpensesView(tripId);
  return <TripExpenseCard data={res.ok ? res.data : null} createdTz={createdTz} />;
}

async function TitipSection({ tripId, tripClosed }: { tripId: string; tripClosed: boolean }) {
  const res = await listTripTitipsView(tripId);
  return <TripTitipCard titips={res.ok ? res.data.content : null} tripClosed={tripClosed} />;
}

async function CargoSection({ tripId }: { tripId: string }) {
  const res = await listTripCargoView(tripId);
  return <TripCargoCard shipments={res.ok ? res.data.content : null} />;
}
