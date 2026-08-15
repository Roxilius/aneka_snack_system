import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  CategoriesSkeleton,
  CategoriesView,
  listCategoriesView,
  parseCategoryPanel,
  parseCategoryQuery,
  type CategoryPanel,
  type CategoryQuery,
} from "@/features/owner/categories";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Kategori produk (F-05 · §4.3). URL-first: `searchParams` = Promise (Next 16, di-await).
 *
 * Layar ini menutup lubang nyata: tanpa CRUD kategori, instalasi baru hanya punya
 * kategori dari seed dan owner tak punya cara menambah yang keempat — sementara SETIAP
 * produk wajib berkategori, dan kategori itulah yang memasok awalan kode SKU otomatis.
 */
export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/categories"));

  const sp = await searchParams;
  const query = parseCategoryQuery(sp);
  const panel = parseCategoryPanel(sp);

  // Keluarga `category:*` SENDIRI sejak V003 §9.11 — sebelumnya menumpang `product:*`,
  // sehingga siapa yang boleh mengubah pengelompokan katalog & awalan SKU hanya akibat
  // sampingan dari izin produk. Cocokkan dengan `CategoryController`.
  const permissions = {
    canCreate: hasPermission(user, PERMISSIONS.CATEGORY_CREATE),
    canUpdate: hasPermission(user, PERMISSIONS.CATEGORY_UPDATE),
    canDelete: hasPermission(user, PERMISSIONS.CATEGORY_DELETE),
  };

  return (
    <>
      <PageHeader
        title="Kategori"
        subtitle="Menentukan awalan kode SKU produk"
        notificationSlot={<NotificationSlot />}
      />
      <div className="p-4 lg:p-6">
        {/* Panel sengaja TIDAK ikut ke dalam key: membukanya tak boleh memuat ulang daftar. */}
        <Suspense key={query.page} fallback={<CategoriesSkeleton />}>
          <CategoriesData query={query} panel={panel} permissions={permissions} />
        </Suspense>
      </div>
    </>
  );
}

async function CategoriesData({
  query,
  panel,
  permissions,
}: {
  query: CategoryQuery;
  panel: CategoryPanel;
  permissions: { canCreate: boolean; canUpdate: boolean; canDelete: boolean };
}) {
  const result = await listCategoriesView(query);
  if (!result.ok) return <LoadError failure={result} />;

  return (
    <CategoriesView
      categories={result.data.content}
      metadata={result.data.metadata}
      query={query}
      panel={panel}
      permissions={permissions}
    />
  );
}
