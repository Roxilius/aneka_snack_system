import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  PricingSkeleton,
  PricingView,
  listActiveProductsView,
  listPriceCodesView,
  parsePriceCodeQuery,
  parsePricingPanel,
  type PriceCodeQuery,
  type PricingPanel,
} from "@/features/owner/pricing";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

interface PricingPagePermissions {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

/**
 * Daftar price code (§4.6). URL-first: `searchParams` = Promise (Next 16, di-await).
 *
 * Berbeda dari Outlet & Produk, barisnya ADALAH tautan ke halaman detail: di sini
 * detail memang punya isi sendiri — seluruh produk beserta harganya — yang tidak muat
 * di panel geser. Panel di layar ini hanya menyunting identitas (kode/nama/deskripsi).
 */
export default async function OwnerPricingPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/pricing"));

  const sp = await searchParams;
  const query = parsePriceCodeQuery(sp);
  const panel = parsePricingPanel(sp);

  const permissions: PricingPagePermissions = {
    canCreate: hasPermission(user, PERMISSIONS.PRICE_CODE_CREATE),
    canUpdate: hasPermission(user, PERMISSIONS.PRICE_CODE_UPDATE),
    canDelete: hasPermission(user, PERMISSIONS.PRICE_CODE_DELETE),
  };

  return (
    <>
      <PageHeader
        title="Harga Outlet"
        subtitle="Daftar harga bernama yang dipakai bersama oleh banyak outlet"
        notificationSlot={<NotificationSlot />}
      />
      <div className="p-4 lg:p-6">
        {/*
          `key` berisi seluruh query supaya kerangka muncul di SETIAP perubahan pencarian.
          Keadaan panel sengaja TIDAK ikut: membuka panel tak boleh memuat ulang daftar.
        */}
        <Suspense key={`${query.search}|${query.page}`} fallback={<PricingSkeleton />}>
          <PricingData query={query} panel={panel} permissions={permissions} />
        </Suspense>
      </div>
    </>
  );
}

async function PricingData({
  query,
  panel,
  permissions,
}: {
  query: PriceCodeQuery;
  panel: PricingPanel;
  permissions: PricingPagePermissions;
}) {
  /**
   * Dua permintaan paralel. Jumlah produk aktif hanya dipakai sebagai PENYEBUT
   * ("3 dari 9"), jadi kegagalannya tidak menggagalkan daftar — angkanya hilang, price
   * code-nya tetap terbaca.
   */
  const [priceCodes, products] = await Promise.all([
    listPriceCodesView(query),
    listActiveProductsView(),
  ]);

  if (!priceCodes.ok) return <LoadError failure={priceCodes} />;

  return (
    <PricingView
      priceCodes={priceCodes.data.content}
      metadata={priceCodes.data.metadata}
      totalProducts={products.ok ? products.data.length : null}
      query={query}
      panel={panel}
      permissions={permissions}
    />
  );
}
