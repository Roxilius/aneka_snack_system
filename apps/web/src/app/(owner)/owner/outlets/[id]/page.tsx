import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import type { Outlet } from "@anekasnack/types";
import {
  OutletActivitiesCard,
  OutletCardSkeleton,
  OutletDetailActions,
  OutletDetailHeader,
  OutletInfoCard,
  OutletInvoicesCard,
  OutletKpiRow,
  OutletKpiSkeleton,
  OutletPriceCard,
  getOutletReceivableView,
  getOutletSalesSummaryView,
  getOutletView,
  getPriceCodeView,
  listOutletActivitiesView,
  listOutletInvoicesView,
  listOutletRoutesView,
} from "@/features/owner/outlets";
import { listActiveProductsView } from "@/features/owner/pricing";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Detail outlet (§4.5). Menjawab pertanyaan yang tak bisa dijawab daftar: **outlet ini
 * sehat atau tidak, dan apa yang harus saya lakukan?**
 *
 * Halaman ini sengaja TIDAK dibuat di sesi Outlet (9 Agu) karena isinya milik modul yang
 * belum digarap. Ia lahir sekarang bersama sisi baca modul penjualan — penjualan 30
 * hari, piutang berjalan, transaksi terakhir, riwayat kunjungan — yang tak satu pun
 * muat di panel geser.
 *
 * Tidak ada endpoint "detail outlet" tunggal: halaman merakit ENAM sumber
 * (`/outlets/{id}`, `/invoices`(+summary), `/receivables`, `/activities`, `/routes`,
 * `/price-codes/{id}`) di Suspense terpisah, sehingga kartu yang lambat tidak menahan
 * judul.
 */
export default async function OutletDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/outlets/[id]"));
  const { id } = await params;

  const permissions = {
    canUpdate: hasPermission(user, PERMISSIONS.OUTLET_UPDATE),
    canDelete: hasPermission(user, PERMISSIONS.OUTLET_DELETE),
    canApprove: hasPermission(user, PERMISSIONS.OUTLET_APPROVE),
  };
  /**
   * Angka uang & kunjungan punya keluarga izin SENDIRI (§7, §8) — WAREHOUSE_STAFF
   * memegang `outlet:read` tapi tidak boleh melihat keduanya. Kartunya di-gate di sini,
   * bukan dibiarkan memanggil endpoint yang pasti 403 dan menampilkan kegagalan berisik
   * di halaman yang sebenarnya baik-baik saja.
   */
  const canReadMoney = hasPermission(user, PERMISSIONS.INVOICE_READ);
  const canReadActivity = hasPermission(user, PERMISSIONS.ACTIVITY_READ);
  const canReadPriceCode = hasPermission(user, PERMISSIONS.PRICE_CODE_READ);
  const canReadRoutes = hasPermission(user, PERMISSIONS.ROUTE_READ);

  // Entitas utama di-await DI LUAR Suspense: judul halaman harus benar sejak awal,
  // dan seluruh kartu di bawah bergantung pada outlet ini ada.
  const outlet = await getOutletView(id);

  return (
    <>
      <PageHeader
        title={outlet.ok ? outlet.data.name : "Outlet"}
        notificationSlot={<NotificationSlot />}
      />
      <div className="p-4 lg:p-6">
        {!outlet.ok ? (
          <LoadError failure={outlet} />
        ) : (
          <div className="flex flex-col gap-4 lg:gap-5">
            <OutletDetailHeader
              outlet={outlet.data}
              actionsSlot={
                <OutletDetailActions outlet={outlet.data} permissions={permissions} />
              }
            />

            <Suspense fallback={<OutletKpiSkeleton />}>
              <SummarySection
                outletId={id}
                canReadMoney={canReadMoney}
                canReadActivity={canReadActivity}
                canReadRoutes={canReadRoutes}
              />
            </Suspense>

            <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
              <OutletInfoCard outlet={outlet.data} />

              {canReadPriceCode ? (
                <Suspense fallback={<OutletCardSkeleton rows={2} label="Memuat harga outlet" />}>
                  <PriceSection outlet={outlet.data} />
                </Suspense>
              ) : null}
            </div>

            {canReadMoney ? (
              <Suspense fallback={<OutletCardSkeleton rows={4} label="Memuat transaksi" />}>
                <InvoicesSection outletId={id} />
              </Suspense>
            ) : null}

            {canReadActivity ? (
              <Suspense fallback={<OutletCardSkeleton rows={3} label="Memuat riwayat kunjungan" />}>
                <ActivitiesSection outletId={id} />
              </Suspense>
            ) : null}
          </div>
        )}
      </div>
    </>
  );
}

/**
 * Empat KPI dirakit BERSAMA: keempatnya berdiri di atas sumber berbeda, dan memisahkan
 * tiap kartu ke Suspense sendiri membuat baris itu berkedip empat kali berurutan.
 *
 * Tiap sumber boleh gagal SENDIRI-SENDIRI — kartunya menampilkan "—" dan sisanya tetap
 * terbaca. Outlet yang piutangnya gagal dihitung tetap layak dilihat penjualannya.
 */
async function SummarySection({
  outletId,
  canReadMoney,
  canReadActivity,
  canReadRoutes,
}: {
  outletId: string;
  canReadMoney: boolean;
  canReadActivity: boolean;
  canReadRoutes: boolean;
}) {
  const [summary, receivable, activities, routes] = await Promise.all([
    canReadMoney ? getOutletSalesSummaryView(outletId) : Promise.resolve(null),
    canReadMoney ? getOutletReceivableView(outletId) : Promise.resolve(null),
    canReadActivity ? listOutletActivitiesView(outletId, 1) : Promise.resolve(null),
    canReadRoutes ? listOutletRoutesView(outletId) : Promise.resolve(null),
  ]);

  return (
    <OutletKpiRow
      outletId={outletId}
      showMoney={canReadMoney}
      showActivity={canReadActivity}
      showRoutes={canReadRoutes}
      salesSummary={summary?.ok ? summary.data : undefined}
      receivable={receivable?.ok ? receivable.data : undefined}
      // Daftar sudah diurut terbaru dulu; `size=1` karena KPI hanya butuh yang terakhir.
      lastActivity={activities?.ok ? activities.data.content[0] : undefined}
      routes={routes?.ok ? routes.data : undefined}
    />
  );
}

/**
 * Kartu harga. Outlet TANPA price code tidak memanggil apa pun — seluruh produknya
 * memakai harga dasar, dan permintaan yang pasti tak berguna hanya memperlambat halaman.
 */
async function PriceSection({ outlet }: { outlet: Outlet }) {
  if (!outlet.priceCodeId) {
    return <OutletPriceCard outlet={outlet} />;
  }

  const [priceCode, products] = await Promise.all([
    getPriceCodeView(outlet.priceCodeId),
    listActiveProductsView(),
  ]);

  return (
    <OutletPriceCard
      outlet={outlet}
      priceCode={priceCode.ok ? priceCode.data : undefined}
      // Penyebut "3 dari 9" saja — kegagalannya tidak menggagalkan kartunya.
      totalProducts={products.ok ? products.data.length : undefined}
    />
  );
}

async function InvoicesSection({ outletId }: { outletId: string }) {
  const invoices = await listOutletInvoicesView(outletId);
  if (!invoices.ok) return <LoadError failure={invoices} />;
  return (
    <OutletInvoicesCard
      invoices={invoices.data.content}
      metadata={invoices.data.metadata}
    />
  );
}

async function ActivitiesSection({ outletId }: { outletId: string }) {
  const activities = await listOutletActivitiesView(outletId);
  if (!activities.ok) return <LoadError failure={activities} />;
  return (
    <OutletActivitiesCard
      activities={activities.data.content}
      metadata={activities.data.metadata}
    />
  );
}
