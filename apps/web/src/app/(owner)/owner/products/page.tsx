import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  ProductsSkeleton,
  ProductsView,
  getCategoryView,
  listProductsView,
  parseProductPanel,
  parseProductQuery,
  type ProductPanel,
  type ProductQuery,
} from "@/features/owner/products";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Daftar produk (F-05 · §4.4). URL-first: `searchParams` = Promise (Next 16, di-await).
 *
 * Pencarian, filter kategori, filter status, halaman, DAN keadaan panel semuanya hidup
 * di URL — sehingga hasil filter bisa dikirim ke staf lewat WhatsApp, dan tombol Back
 * menutup panel alih-alih meninggalkan halaman.
 */
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/products"));

  const sp = await searchParams;
  const query = parseProductQuery(sp);
  const panel = parseProductPanel(sp);

  const permissions = {
    canCreate: hasPermission(user, PERMISSIONS.PRODUCT_CREATE),
    canUpdate: hasPermission(user, PERMISSIONS.PRODUCT_UPDATE),
    canDelete: hasPermission(user, PERMISSIONS.PRODUCT_DELETE),
  };

  return (
    <>
      <PageHeader title="Produk" notificationSlot={<NotificationSlot />} />
      <div className="p-4 lg:p-6">
        {/*
          `key` berisi seluruh query supaya kerangka muncul di SETIAP perubahan filter,
          bukan hanya muat pertama — pola yang sama dipakai Owner Dashboard. Keadaan
          panel sengaja TIDAK ikut ke dalam key: membuka panel tidak boleh memuat ulang
          daftar di belakangnya.
        */}
        <Suspense
          key={`${query.search}|${query.categoryId}|${query.status}|${query.page}`}
          fallback={<ProductsSkeleton />}
        >
          <ProductsData query={query} panel={panel} permissions={permissions} />
        </Suspense>
      </div>
    </>
  );
}

async function ProductsData({
  query,
  panel,
  permissions,
}: {
  query: ProductQuery;
  panel: ProductPanel;
  permissions: { canCreate: boolean; canUpdate: boolean; canDelete: boolean };
}) {
  /**
   * Kategori TIDAK lagi ditarik seluruhnya di sini. Dropdown-nya kini mencari di server
   * (mekanisme yang sama dengan Outlet & Provinsi), jadi yang tersisa untuk halaman ini
   * hanyalah melabeli filter yang sedang aktif — URL cuma menyimpan idnya.
   */
  const [products, category] = await Promise.all([
    listProductsView(query),
    query.categoryId ? getCategoryView(query.categoryId) : Promise.resolve(null),
  ]);

  if (!products.ok) return <LoadError failure={products} />;

  return (
    <ProductsView
      products={products.data.content}
      metadata={products.data.metadata}
      // Label yang gagal dimuat TIDAK menggagalkan daftar: filternya tampil sebagai
      // "Semua kategori" sampai dropdown dibuka, tapi 214 produk tetap terbaca.
      selectedCategory={
        category?.ok ? { value: category.data.id, label: category.data.name } : undefined
      }
      query={query}
      panel={panel}
      permissions={permissions}
    />
  );
}
