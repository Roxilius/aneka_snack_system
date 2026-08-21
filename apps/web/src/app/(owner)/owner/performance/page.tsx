import { Suspense } from "react";
import {
  PerformanceSkeleton,
  PerformanceView,
  listSalesPerformanceView,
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
 * Performance per Sales (UC-O-23 · §14.5). URL-first: `searchParams` = Promise, di-await.
 *
 * Daftar ORANG, bukan daftar pekerjaan — kebalikan `/owner/receivables`. Setiap sales
 * aktif muncul termasuk yang seluruh angkanya nol, sebab yang dicari owner saat menilai
 * justru siapa yang tidak bergerak. Daftar yang benar-benar kosong karena itu berarti tak
 * ada akun sales aktif, dan kalimatnya mengatakan ITU (di `PerformanceView`), bukan
 * "belum ada penjualan".
 *
 * **Tanpa route mock** (keputusan 13 Agu 2026): dengan `API_BASE_URL` kosong, layar ini
 * merender keadaan gagal-muat alih-alih data karangan. Itu bentuk yang dipilih — mau
 * mencobanya, isi env dulu dan nyalakan backend.
 */
export default async function OwnerPerformancePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePermissionPage(permissionForRoute("/owner/performance"));

  const query = parsePerformanceQuery(await searchParams);

  return (
    <>
      <PageHeader
        title="Performance per Sales"
        subtitle="Peringkat sales pada satu periode, dasar penilaian & insentif"
        notificationSlot={<NotificationSlot />}
      />

      <div className="p-4 lg:p-6">
        {/*
          `key` memuat periode DAN urutannya. Urutan ikut dengan sengaja: mengurut ulang
          berarti permintaan baru ke server (§14.5 mengurutkan di sana), dan tanpa kerangka
          angka lama bertahan di layar sampai yang baru tiba — pada tabel uang, angka lama
          yang bertahan terbaca sebagai jawaban atas urutan yang baru.
        */}
        <Suspense
          key={`${query.period}|${query.dateFrom}|${query.dateTo}|${query.sortBy}|${query.order}`}
          fallback={<PerformanceSkeleton />}
        >
          <PerformanceData query={query} />
        </Suspense>
      </div>
    </>
  );
}

async function PerformanceData({ query }: { query: PerformanceQuery }) {
  const result = await listSalesPerformanceView(query);

  // Gagal-muat memakai `LoadError` (pesan dipetakan dari `errors.code` lewat
  // `messageForCode`, §16.2), bukan kalimat tulis tangan — layar ini tidak boleh punya
  // sebutan sendiri untuk "sesi habis".
  if (!result.ok) return <LoadError failure={result} />;

  return <PerformanceView data={result.data} query={query} />;
}
