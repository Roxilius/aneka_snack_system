import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  CargoSkeleton,
  CargoView,
  findPendingTopupView,
  listCargoView,
  listRunningTripsView,
  listWarehouseLocationsView,
} from "@/features/warehouse/cargo";
import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

const firstOf = (raw: string | string[] | undefined): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

/**
 * Layar Cargo gudang (§6.2). URL-first: `searchParams` = Promise (Next 16, di-await).
 *
 * Dijaga `cargo:read`, BUKAN `stock:movement` seperti sebelumnya — layar ini dilayani
 * `GET /cargo/shipments` yang memang dijaga izin itu. Gate menu yang berbeda dari gate
 * endpoint memindahkan penolakan dari tempat yang bisa dijelaskan ke tempat yang tidak.
 *
 * Panel buat-cargo dibuka lewat `?new=1`, dan dari kotak masuk top-up lewat
 * `?new=1&topupRequestId=…` — keadaannya di URL supaya tautan itu bisa dikirim ke staf
 * lain dan tombol Back menutupnya.
 */
export default async function WarehouseCargoPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/warehouse/cargo"));
  const sp = await searchParams;
  const page = Math.max(0, Number.parseInt(firstOf(sp.page), 10) || 0);
  const topupRequestId = firstOf(sp.topupRequestId);
  // Panel juga terbuka bila hanya `?topupRequestId=` yang ada: tautan dari kotak masuk
  // tak boleh gagal membuka panel hanya karena satu parameter tertinggal.
  const panelOpen = firstOf(sp.new) === "1" || Boolean(topupRequestId);
  const canCreate = hasPermission(user, PERMISSIONS.CARGO_CREATE);

  return (
    <>
      <PageHeader title="Cargo" subtitle="Kiriman stok susulan ke sales lewat ekspedisi" />
      <div className="p-4 lg:p-6">
        <Suspense key={`${page}|${panelOpen}|${topupRequestId}`} fallback={<CargoSkeleton />}>
          <CargoData
            page={page}
            panelOpen={panelOpen && canCreate}
            topupRequestId={topupRequestId}
            canCreate={canCreate}
          />
        </Suspense>
      </div>
    </>
  );
}

async function CargoData({
  page,
  panelOpen,
  topupRequestId,
  canCreate,
}: {
  page: number;
  panelOpen: boolean;
  topupRequestId: string;
  canCreate: boolean;
}) {
  /**
   * Tiga sumber pendukung hanya diminta bila panelnya memang akan dibuka — daftar trip
   * & gudang tak ada gunanya bagi staf yang cuma membaca kiriman, dan memanggilnya
   * setiap kali halaman dibuka menambah tiga permintaan yang selalu terbuang.
   */
  const [cargo, trips, warehouses, topup] = await Promise.all([
    listCargoView(page),
    panelOpen ? listRunningTripsView() : Promise.resolve(null),
    panelOpen ? listWarehouseLocationsView() : Promise.resolve(null),
    panelOpen && topupRequestId ? findPendingTopupView(topupRequestId) : Promise.resolve(null),
  ]);

  if (!cargo.ok) return <LoadError failure={cargo} />;

  return (
    <CargoView
      shipments={cargo.data.content}
      metadata={cargo.data.metadata}
      panelOpen={panelOpen}
      trips={trips?.ok ? trips.data.content : []}
      warehouses={warehouses?.ok ? warehouses.data : []}
      /**
       * `null` berarti "kiriman tanpa diminta" — termasuk saat permintaannya gagal
       * dimuat atau sudah tidak `PENDING`. Panel tetap terbuka dengan packing list
       * kosong alih-alih macet: gudang tetap bisa mengirim, hanya tidak menautkannya.
       */
      topupRequest={topup?.ok ? topup.data : null}
      canCreate={canCreate}
    />
  );
}
