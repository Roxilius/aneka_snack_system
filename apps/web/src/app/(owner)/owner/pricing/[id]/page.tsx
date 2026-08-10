import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  PriceCodeDetailHeader,
  PriceCodeDetailSkeleton,
  PriceEditor,
  getPriceCodeView,
  listActiveProductsView,
} from "@/features/owner/pricing";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Detail price code (§4.6) — SELURUH produk aktif beserta harganya.
 *
 * Halaman ini ada, sementara `/owner/outlets/[id]` sengaja tidak, karena isinya memang
 * milik halaman ini sendiri: tabel harga puluhan produk yang disunting sebagai satu
 * draf lalu disimpan sekali. Menaruhnya di panel geser berarti menyunting katalog lewat
 * lubang selebar 440px.
 */
export default async function PriceCodeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/pricing/[id]"));
  const { id } = await params;

  const canUpdate = hasPermission(user, PERMISSIONS.PRICE_CODE_UPDATE);

  return (
    <>
      <PageHeader title="Harga Outlet" notificationSlot={<NotificationSlot />} />
      <div className="p-4 lg:p-6">
        <Suspense fallback={<PriceCodeDetailSkeleton />}>
          <PriceCodeData id={id} canUpdate={canUpdate} />
        </Suspense>
      </div>
    </>
  );
}

async function PriceCodeData({ id, canUpdate }: { id: string; canUpdate: boolean }) {
  /**
   * Keduanya WAJIB berhasil, tidak seperti kartu-kartu di detail produk: daftar produk
   * yang tidak lengkap membuat Simpan MENGHAPUS harga produk yang tidak ikut termuat —
   * `PUT /items` mengganti seluruh isi. Lebih baik layar gagal dengan jujur.
   */
  const [priceCode, products] = await Promise.all([
    getPriceCodeView(id),
    listActiveProductsView(),
  ]);

  if (!priceCode.ok) return <LoadError failure={priceCode} />;
  if (!products.ok) return <LoadError failure={products} />;

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <PriceCodeDetailHeader priceCode={priceCode.data} canUpdate={canUpdate} />
      <PriceEditor
        priceCode={priceCode.data}
        products={products.data}
        canUpdate={canUpdate}
      />
    </div>
  );
}
