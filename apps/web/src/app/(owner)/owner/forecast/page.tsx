import { Suspense } from "react";
import {
  ForecastSkeleton,
  ForecastView,
  listProductForecastsView,
  parseForecastQuery,
  type ForecastQuery,
} from "@/features/owner/forecast";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Perkiraan kebutuhan produksi (FR-FCST · §14.4). URL-first: `searchParams` = Promise
 * (Next 16, di-await).
 *
 * Satu-satunya layar yang menjawab "apa yang harus saya produksi minggu ini" — ia
 * menggabungkan rata-rata penjualan dengan sisa stok. Periode dan saringan hidup di URL
 * sehingga hasilnya bisa dikirim ke staf gudang lewat tautan.
 */
export default async function OwnerForecastPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePermissionPage(permissionForRoute("/owner/forecast"));

  const query = parseForecastQuery(await searchParams);

  return (
    <>
      <PageHeader title="Forecast" notificationSlot={<NotificationSlot />} />

      <div className="p-4 lg:p-6">
        {/*
          `key` berisi periode supaya kerangka muncul setiap kali jendelanya diganti,
          bukan hanya pada muat pertama — pola yang sama dipakai Produk & Owner Dashboard.
          Saringan urgency ikut ke dalam key meski disaring di klien: tanpa itu perpindahan
          tab terasa menggantung karena tidak ada satu pun tanda bahwa layar sedang bekerja.
        */}
        <Suspense key={`${query.period}|${query.urgency}`} fallback={<ForecastSkeleton />}>
          <ForecastData query={query} />
        </Suspense>
      </div>
    </>
  );
}

async function ForecastData({ query }: { query: ForecastQuery }) {
  const forecasts = await listProductForecastsView(query.period);

  // Gagal-muat memakai `LoadError` (pesan dipetakan dari `errors.code`, §16.2), bukan
  // kalimat tulis tangan — layar ini tidak boleh punya sebutan sendiri untuk sesi habis.
  if (!forecasts.ok) return <LoadError failure={forecasts} />;

  return <ForecastView forecasts={forecasts.data} query={query} />;
}
