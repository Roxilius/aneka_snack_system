import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import type { Product, StockLocation } from "@anekasnack/types";
import {
  DetailCardSkeleton,
  ProductBatchesCard,
  ProductDetailHeader,
  ProductForecastBanner,
  ProductKpiRow,
  ProductMovementsCard,
  ProductPricesCard,
  ProductStockCard,
  SummarySkeleton,
  getProductForecastView,
  getProductStockSummaryView,
  getProductView,
  listProductBalancesView,
  listProductBatchesView,
  listProductMovementsView,
  listProductPriceCodesView,
} from "@/features/owner/products";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Detail produk (§4.4). Halaman ini ada hanya karena menjawab pertanyaan yang tak bisa
 * dijawab daftar: **produk ini sehat atau tidak, dan apa yang harus saya lakukan?**
 * Urutannya mengikuti pertanyaan itu — peringatan & tindakan dulu, angka pendukung,
 * baru rincian.
 *
 * Tidak ada satu pun endpoint "detail produk" tunggal: layar ini merakit LIMA sumber
 * (`/products/{id}`, `/stock/balances`(+summary), `/price-codes/items`,
 * `/stock/movements`, `/production-batches`) di dalam Suspense terpisah, sehingga kartu
 * yang lambat tidak menahan judul dan harga.
 */
export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/products/[id]"));
  const { id } = await params;

  const canUpdate = hasPermission(user, PERMISSIONS.PRODUCT_UPDATE);
  const canDelete = hasPermission(user, PERMISSIONS.PRODUCT_DELETE);
  const canViewStock = hasPermission(user, PERMISSIONS.STOCK_VIEW);
  const canViewForecast = hasPermission(user, PERMISSIONS.FORECAST_VIEW);
  /**
   * Price code punya keluarga izin TERSENDIRI (§4.6) — WAREHOUSE_STAFF memegang
   * `product:read` tapi TIDAK boleh melihat harga. Tanpa gate ini, kartunya akan
   * memanggil endpoint yang pasti membalas 403 dan menampilkan kegagalan berisik di
   * halaman yang sebenarnya baik-baik saja.
   */
  const canViewPrices = hasPermission(user, PERMISSIONS.PRICE_CODE_READ);

  const product = await getProductView(id);

  return (
    <>
      <PageHeader
        title={product.ok ? product.data.name : "Produk"}
        notificationSlot={<NotificationSlot />}
      />
      <div className="p-4 lg:p-6">
        {!product.ok ? (
          <LoadError failure={product} />
        ) : (
          <div className="flex flex-col gap-4 lg:gap-5">
            <ProductDetailHeader
              product={product.data}
              canUpdate={canUpdate}
              canDelete={canDelete}
            />

            <Suspense fallback={<SummarySkeleton />}>
              <SummarySection
                productId={id}
                product={product.data}
                canViewStock={canViewStock}
                canViewForecast={canViewForecast}
              />
            </Suspense>

            <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
              {canViewStock ? (
                <Suspense fallback={<DetailCardSkeleton label="Memuat sebaran stok" />}>
                  <StockSection productId={id} />
                </Suspense>
              ) : null}

              {canViewPrices ? (
                <Suspense fallback={<DetailCardSkeleton label="Memuat harga price code" />}>
                  <PricesSection productId={id} basePrice={product.data.basePrice} />
                </Suspense>
              ) : null}
            </div>

            {canViewStock ? (
              <>
                <Suspense fallback={<DetailCardSkeleton rows={4} label="Memuat pergerakan stok" />}>
                  <MovementsSection productId={id} />
                </Suspense>
                <Suspense fallback={<DetailCardSkeleton rows={2} label="Memuat batch produksi" />}>
                  <BatchesSection productId={id} unit={product.data.unit} />
                </Suspense>
              </>
            ) : null}
          </div>
        )}
      </div>
    </>
  );
}

/**
 * Banner peringatan + baris KPI dirakit BERSAMA: keduanya berdiri di atas dua sumber
 * yang sama (ringkasan stok & forecast), jadi memisahkannya hanya membuat KPI berkedip
 * sendiri beberapa ratus milidetik setelah banner-nya muncul.
 */
async function SummarySection({
  productId,
  product,
  canViewStock,
  canViewForecast,
}: {
  productId: string;
  product: Product;
  canViewStock: boolean;
  canViewForecast: boolean;
}) {
  const [summary, forecast] = await Promise.all([
    canViewStock ? getProductStockSummaryView(productId) : Promise.resolve(null),
    canViewForecast ? getProductForecastView(productId) : Promise.resolve(null),
  ]);

  const sellableQty = summary?.ok === true ? summary.data.sellableQty : undefined;
  const forecastData = forecast?.ok === true ? forecast.data : null;
  const belowThreshold =
    sellableQty !== undefined &&
    product.lowStockThreshold > 0 &&
    sellableQty < product.lowStockThreshold;

  return (
    <div className="flex flex-col gap-4">
      {/* Banner hanya muncul saat memang ADA yang perlu ditindak — bukan setiap kali
          forecast tersedia. Peringatan yang selalu tampil berhenti dibaca. */}
      {forecastData && belowThreshold ? (
        <ProductForecastBanner
          forecast={forecastData}
          lowStockThreshold={product.lowStockThreshold}
          unit={product.unit}
        />
      ) : null}

      <ProductKpiRow product={product} sellableQty={sellableQty} forecast={forecastData} />
    </div>
  );
}

async function StockSection({ productId }: { productId: string }) {
  const [balances, summary] = await Promise.all([
    listProductBalancesView(productId),
    getProductStockSummaryView(productId),
  ]);
  if (!balances.ok) return <LoadError failure={balances} />;
  return (
    <ProductStockCard
      balances={balances.data}
      summary={summary.ok ? summary.data : undefined}
    />
  );
}

async function PricesSection({ productId, basePrice }: { productId: string; basePrice: number }) {
  // Satu sumber saja sekarang: responsnya sudah membawa kode + nama price code-nya
  // sendiri, jadi tidak ada lagi join nama outlet di klien.
  const prices = await listProductPriceCodesView(productId);
  if (!prices.ok) return <LoadError failure={prices} />;
  return <ProductPricesCard items={prices.data} basePrice={basePrice} />;
}

async function MovementsSection({ productId }: { productId: string }) {
  const [movements, balances] = await Promise.all([
    listProductMovementsView(productId),
    listProductBalancesView(productId),
  ]);
  if (!movements.ok) return <LoadError failure={movements} />;

  /**
   * Nama lokasi tidak dikirim `/stock/movements` (hanya id), dan tidak ada endpoint master
   * lokasi. Saldo stok memuat pasangan id→nama untuk lokasi yang relevan dengan produk ini,
   * jadi dipakai sebagai kamus — lokasi yang tak dikenal jatuh ke label umum.
   */
  const locations: StockLocation[] = balances.ok
    ? [
        ...new Map(
          balances.data
            .filter((b) => b.locationName)
            .map((b): [string, StockLocation] => [
              b.locationId,
              {
                id: b.locationId,
                name: b.locationName as string,
                type: b.locationType ?? "WAREHOUSE",
                // Saldo stok tidak membawa status lokasi, dan kamus ini hanya dipakai
                // untuk MELABELI baris yang sudah ada — lokasi yang punya saldo memang
                // sedang dipakai, jadi `true` di sini bukan tebakan tentang data lain.
                isActive: true,
              },
            ]),
        ).values(),
      ]
    : [];

  return <ProductMovementsCard movements={movements.data} locations={locations} />;
}

async function BatchesSection({ productId, unit }: { productId: string; unit: string }) {
  const batches = await listProductBatchesView(productId);
  return batches.ok ? (
    <ProductBatchesCard batches={batches.data} unit={unit} />
  ) : (
    <LoadError failure={batches} />
  );
}
