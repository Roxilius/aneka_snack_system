import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  FocReportSkeleton,
  FocReportView,
  PendingReportsNote,
  listFocReportView,
  parseFocQuery,
  type FocQuery,
} from "@/features/owner/reports";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Laporan Owner — UC-O-22. Satu laporan hidup (barang gratis / FOC), sisanya masih
 * menunggu modul reporting backend dan disebut apa adanya di bawahnya.
 *
 * **Dua izin yang berbeda, dan itu disengaja.** Halamannya dijaga `report:export`
 * (turunan `nav-config`), sedangkan datanya dilayani `GET /foc-transactions` yang dijaga
 * `activity:read`. Gate halaman TIDAK dilonggarkan menjadi `activity:read`: yang
 * menentukan siapa boleh membuka menu Laporan tetap satu sumber di `nav-config`, dan
 * menurunkannya di sini akan membuat menu & akses menyimpang diam-diam.
 *
 * Bagian FOC karena itu digating SENDIRI. Bila pengguna tak punya `activity:read`,
 * bagiannya DIHILANGKAN sama sekali — bukan dirender kosong. Bagian kosong permanen
 * terbaca seperti laporan yang rusak, sekaligus mengiklankan angka yang justru bukan
 * haknya. Pola yang sama dipakai kartu uang & kunjungan di `/owner/outlets/[id]`.
 */
export default async function OwnerReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/reports"));
  const sp = await searchParams;
  const query = parseFocQuery(sp);
  const canReadFoc = hasPermission(user, PERMISSIONS.ACTIVITY_READ);

  return (
    <>
      <PageHeader
        title="Laporan"
        // Subjudul ikut hilang bersama bagiannya: menjanjikan laporan FOC di kepala
        // halaman yang tak memuatnya berarti menyuruh pengguna mencari sesuatu yang
        // memang tidak ada di sana untuknya.
        subtitle={canReadFoc ? "Barang gratis (FOC) pada periode berjalan" : undefined}
        notificationSlot={<NotificationSlot />}
      />

      <div className="flex flex-col gap-4 p-4 lg:gap-5 lg:p-6">
        {canReadFoc ? (
          <Suspense
            // Filter ikut kunci: tanpa itu Next menahan tampilan LAMA saat periode
            // berpindah, sehingga skeleton tak pernah muncul dan laporan terlihat
            // membeku sesaat pada angka periode sebelumnya.
            key={`${query.dateFrom}|${query.dateTo}|${query.reason}|${query.page}`}
            fallback={<FocReportSkeleton />}
          >
            <FocReportData query={query} />
          </Suspense>
        ) : null}

        <PendingReportsNote />
      </div>
    </>
  );
}

/** Daftar FOC beserta rekap periodenya — satu permintaan, satu filter. */
async function FocReportData({ query }: { query: FocQuery }) {
  const page = await listFocReportView(query);
  if (!page.ok) return <LoadError failure={page} />;
  return <FocReportView page={page.data} query={query} />;
}
