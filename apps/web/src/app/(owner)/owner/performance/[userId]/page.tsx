import { Suspense } from "react";
import {
  PerformanceDetailSkeleton,
  PerformanceDetailView,
  getSalesPerformanceDetailView,
  parsePerformanceQuery,
  type PerformanceQuery,
} from "@/features/owner/performance";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Rincian performance satu sales (UC-O-23 · §14.6).
 *
 * SATU `Suspense`, bukan beberapa seperti `/owner/outlets/[id]`: seluruh isi halaman ini
 * datang dari SATU permintaan, jadi memecahnya hanya akan menampilkan beberapa kerangka
 * yang selesai bersamaan.
 *
 * Periodenya dibawa dari halaman peringkat lewat query — tanpa itu, mengklik satu baris
 * akan membuka rincian untuk rentang yang BERBEDA dari angka yang baru saja diklik, dan
 * selisihnya terbaca sebagai data yang salah.
 */
export default async function OwnerPerformanceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  await requirePermissionPage(permissionForRoute("/owner/performance/[userId]"));

  const [{ userId }, sp] = await Promise.all([params, searchParams]);
  const query = parsePerformanceQuery(sp);

  return (
    <>
      <PageHeader
        title="Rincian Performance"
        subtitle="Trip dan dokumen yang membentuk angka penilaian"
        notificationSlot={<NotificationSlot />}
      />

      <div className="p-4 lg:p-6">
        <Suspense
          key={`${userId}|${query.period}|${query.dateFrom}|${query.dateTo}`}
          fallback={<PerformanceDetailSkeleton />}
        >
          <PerformanceDetailData userId={userId} query={query} />
        </Suspense>
      </div>
    </>
  );
}

async function PerformanceDetailData({
  userId,
  query,
}: {
  userId: string;
  query: PerformanceQuery;
}) {
  const result = await getSalesPerformanceDetailView(userId, query);

  /**
   * `userId` yang bukan sales aktif dibalas 404 backend, dan `LoadError` memajangnya
   * sebagai "tidak ditemukan" — bukan `notFound()`. Halaman ini tetap punya judul,
   * lonceng, dan jalan kembali ke peringkat; `notFound()` akan membuang semuanya untuk
   * membedakan hal yang sudah terbaca jelas dari pesannya.
   */
  if (!result.ok) return <LoadError failure={result} />;

  return <PerformanceDetailView detail={result.data} query={query} />;
}
