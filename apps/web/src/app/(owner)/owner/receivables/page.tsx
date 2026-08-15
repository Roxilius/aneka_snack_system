import { Suspense } from "react";
import {
  ReceivablesSkeleton,
  ReceivablesView,
  getOutletView,
  listReceivableAgingView,
  parseReceivablesQuery,
  type ReceivablesQuery,
} from "@/features/owner/receivables";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Piutang & Umur Utang (UC-O-20 · §13.1a). URL-first: `searchParams` = Promise, di-await.
 *
 * Daftar PEKERJAAN, bukan daftar outlet — `GET /receivables/aging` membuang outlet yang
 * lunas, sehingga daftar kosong berarti "tidak ada piutang" dan bukan "gagal memuat".
 * Kalimat itu ditulis di keadaan kosongnya, bukan di sini.
 *
 * **Tanpa route mock** (keputusan 13 Agu 2026): dengan `API_BASE_URL` kosong, layar ini
 * merender keadaan gagal-muat alih-alih data karangan. Itu bentuk yang dipilih — mau
 * mencobanya, isi env dulu dan nyalakan backend.
 */
export default async function OwnerReceivablesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePermissionPage(permissionForRoute("/owner/receivables"));

  const query = parseReceivablesQuery(await searchParams);

  return (
    <>
      <PageHeader
        title="Piutang"
        subtitle="Siapa berutang berapa, dan sejak kapan"
        notificationSlot={<NotificationSlot />}
      />

      <div className="p-4 lg:p-6">
        {/*
          `key` berisi SELURUH saringan + halaman supaya kerangka muncul di setiap
          perubahan, bukan hanya pada muat pertama. Tanpa itu, mengganti saringan terasa
          menggantung: angka lama bertahan di layar sampai yang baru tiba, dan pada layar
          uang angka lama yang bertahan terbaca sebagai jawaban atas saringan yang baru.
        */}
        <Suspense
          key={`${query.outletId}|${query.status}|${query.bucket}|${query.dueBefore}|${query.page}`}
          fallback={<ReceivablesSkeleton />}
        >
          <ReceivablesData query={query} />
        </Suspense>
      </div>
    </>
  );
}

async function ReceivablesData({ query }: { query: ReceivablesQuery }) {
  /**
   * Dua permintaan paralel. Yang kedua HANYA saat ada outlet yang disaring: URL cuma
   * menyimpan idnya, dan tanpa pelabelan ini combobox memajang UUID sampai pengguna
   * membuka daftarnya. Berbeda dari `/owner/trips` yang menambang label dari baris yang
   * tampil — di sini cara itu tidak bisa dipakai: outlet yang disaring bisa saja LUNAS,
   * sehingga ia tak punya baris sama sekali dan namanya takkan pernah ditemukan.
   */
  const [page, outlet] = await Promise.all([
    listReceivableAgingView(query),
    query.outletId ? getOutletView(query.outletId) : Promise.resolve(null),
  ]);

  // Gagal-muat memakai `LoadError` (pesan dipetakan dari `errors.code` lewat
  // `messageForCode`, §16.2), bukan kalimat tulis tangan — layar ini tidak boleh punya
  // sebutan sendiri untuk "sesi habis".
  if (!page.ok) return <LoadError failure={page} />;

  return (
    <ReceivablesView
      page={page.data}
      query={query}
      /**
       * Nama outlet yang gagal dimuat TIDAK menggagalkan daftarnya: combobox kembali ke
       * placeholder-nya, dan seluruh angka piutang tetap terbaca.
       */
      selectedOutlet={
        outlet?.ok ? { value: outlet.data.id, label: outlet.data.name } : undefined
      }
    />
  );
}
