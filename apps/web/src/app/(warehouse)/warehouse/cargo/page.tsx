import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  CargoSkeleton,
  CargoView,
  findPendingTopupView,
  listCargoView,
  listRunningTripsView,
  listWarehouseLocationsView,
  parseCargoQuery,
  type CargoQuery,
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
 * Dua keadaan panel, keduanya di URL supaya tautannya bisa dikirim ke staf lain dan
 * tombol Back menutupnya: `?new=1` (buat cargo) dan `?new=1&topupRequestId=…` (dari
 * kotak masuk top-up).
 *
 * RINCIAN kiriman bukan lagi panel `?shipment=` di sini melainkan rute tersendiri
 * (`/warehouse/cargo/[id]`, terdaftar di `UNLISTED_ROUTE_PERMISSIONS`). Sebagai panel ia
 * hanya bisa menampilkan kiriman yang kebetulan ikut di halaman daftar yang sedang
 * dimuat, dan membukanya memuat ULANG seluruh daftar untuk sesuatu yang sekadar dibaca.
 */
export default async function WarehouseCargoPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/warehouse/cargo"));
  const sp = await searchParams;
  const query = parseCargoQuery(sp);
  const topupRequestId = firstOf(sp.topupRequestId);
  // Panel juga terbuka bila hanya `?topupRequestId=` yang ada: tautan dari kotak masuk
  // tak boleh gagal membuka panel hanya karena satu parameter tertinggal.
  const panelOpen = firstOf(sp.new) === "1" || Boolean(topupRequestId);
  const canCreate = hasPermission(user, PERMISSIONS.CARGO_CREATE);

  return (
    <>
      <PageHeader title="Cargo" subtitle="Kiriman stok susulan ke sales lewat ekspedisi" />
      <div className="p-4 lg:p-6">
        <Suspense
          key={`${query.status}|${query.page}|${panelOpen}|${topupRequestId}`}
          fallback={<CargoSkeleton />}
        >
          <CargoData
            query={query}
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
  query,
  panelOpen,
  topupRequestId,
  canCreate,
}: {
  query: CargoQuery;
  panelOpen: boolean;
  topupRequestId: string;
  canCreate: boolean;
}) {
  /**
   * Tiga sumber pendukung hanya diminta bila panel buat-cargo memang akan dibuka —
   * daftar trip & gudang tak ada gunanya bagi staf yang cuma membaca kiriman, dan
   * memanggilnya setiap kali halaman dibuka menambah tiga permintaan yang selalu terbuang.
   */
  const [cargo, trips, warehouses, topup] = await Promise.all([
    listCargoView(query.page, query.status || undefined),
    panelOpen ? listRunningTripsView() : Promise.resolve(null),
    panelOpen ? listWarehouseLocationsView() : Promise.resolve(null),
    panelOpen && topupRequestId ? findPendingTopupView(topupRequestId) : Promise.resolve(null),
  ]);

  if (!cargo.ok) return <LoadError failure={cargo} />;

  /**
   * Nama produk TIDAK dicari di sini. Daftar ini hanya memajang penanda selisih dan
   * hitungan pcs — tak satu pun barisnya menyebut produk, dan yang memerlukannya adalah
   * halaman rincian yang kini punya rutenya sendiri.
   */
  return (
    <CargoView
      shipments={cargo.data.content}
      metadata={cargo.data.metadata}
      query={query}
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
