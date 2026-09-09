import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  ExportHistoryList,
  ExportHistorySkeleton,
  ExportReportForm,
  FocReportSkeleton,
  FocReportView,
  defaultFocRange,
  listFocReportView,
  listReportExportsView,
  parseExportQuery,
  parseFocQuery,
  type ExportQuery,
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
 * Laporan Owner — UC-O-22 (laporan FOC) + UC-O-26 (ekspor berkas).
 *
 * **Dua izin yang berbeda, dan itu disengaja.** Halamannya dijaga `report:export`
 * (turunan `nav-config`), sedangkan laporan FOC di dalamnya dilayani
 * `GET /foc-transactions` yang dijaga `activity:read`. Gate halaman TIDAK dilonggarkan:
 * yang menentukan siapa boleh membuka menu Laporan tetap satu sumber di `nav-config`.
 * Bagian FOC karena itu digating SENDIRI, dan bila pengguna tak punya `activity:read`
 * bagiannya DIHILANGKAN sama sekali — bukan dirender kosong.
 *
 * **Bagian ekspor TIDAK digating ulang**, berbeda dari FOC di atasnya: `POST /report-exports`
 * dan ketiga saudaranya dijaga `report:export`, izin yang SAMA dengan gate halaman ini.
 * Menambahkan gate kedua yang selalu bernilai sama hanya menjanjikan pemisahan yang tak ada.
 *
 * **`PendingReportsNote` DIHAPUS** bersama UC-O-26. Kalimatnya ("ekspor PDF/Excel menunggu
 * modul reporting backend") tidak lagi benar, dan keterangan yang berbohong lebih buruk
 * daripada keterangan yang hilang — pola yang sama dengan keterangan T-2 di `owner/trips`
 * yang hilang sendiri begitu angkanya terisi.
 */
export default async function OwnerReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/reports"));
  const sp = await searchParams;
  const query = parseFocQuery(sp);
  const exportQuery = parseExportQuery(sp);
  const canReadFoc = hasPermission(user, PERMISSIONS.ACTIVITY_READ);

  // Kegagalan unduhan datang sebagai param dari Route Handler proxy — tautan `<a download>`
  // tidak punya tempat lain untuk melaporkannya. Kodenya diterjemahkan di sini, bukan di
  // proxy: yang punya katalog pesan adalah lapisan layar.
  const downloadError = firstOf(sp.downloadError);

  return (
    <>
      <PageHeader
        title="Laporan"
        subtitle={
          canReadFoc
            ? "Barang gratis (FOC) pada periode berjalan, dan ekspor laporan ke berkas"
            : "Ekspor laporan ke berkas"
        }
        notificationSlot={<NotificationSlot />}
      />

      <div className="flex flex-col gap-4 p-4 lg:gap-5 lg:p-6">
        {downloadError && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            {downloadMessage(downloadError)}
          </p>
        )}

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

        {/* Periode baku dihitung di SERVER lalu dioperkan: `new Date()` pada render pertama
            klien menghasilkan nilai yang berbeda dari server — hydration mismatch yang pasti. */}
        <ExportReportForm defaultRange={defaultFocRange()} />

        <Suspense key={`export|${exportQuery.page}`} fallback={<ExportHistorySkeleton />}>
          <ExportHistoryData exportQuery={exportQuery} focQuery={query} />
        </Suspense>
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

/**
 * Riwayat ekspor — Suspense SENDIRI, terpisah dari laporan FOC.
 *
 * Keduanya sumber yang tak berhubungan, dan menyatukannya dalam satu batas Suspense berarti
 * riwayat ekspor yang ringan ikut menunggu laporan FOC yang berat — tepat pada layar yang
 * baru saja dipakai owner menekan "Buat berkas" dan sedang menunggu barisnya muncul.
 */
async function ExportHistoryData({
  exportQuery,
  focQuery,
}: {
  exportQuery: ExportQuery;
  focQuery: FocQuery;
}) {
  const page = await listReportExportsView(exportQuery);
  if (!page.ok) return <LoadError failure={page} />;
  return <ExportHistoryList page={page.data} focQuery={focQuery} />;
}

function firstOf(raw: string | string[] | undefined): string {
  return (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();
}

/**
 * Pesan kegagalan unduhan.
 *
 * Tiga kode yang benar-benar bisa muncul di sini disebut satu per satu — pembedaannya yang
 * penting: "sudah dibersihkan" menuntut owner membuat ulang, sedangkan "belum selesai"
 * cukup menunggu, dan satu kalimat gabungan akan menyuruh keduanya melakukan hal yang salah.
 */
function downloadMessage(code: string): string {
  switch (code) {
    case "REPORT_EXPORT_FILE_EXPIRED":
      return "Berkas laporan ini sudah dibersihkan. Buat ulang ekspornya untuk mengunduh lagi.";
    case "REPORT_EXPORT_NOT_READY":
      return "Berkasnya belum selesai dirakit. Tunggu sebentar, daftarnya akan menyegar sendiri.";
    case "RESOURCE_NOT_FOUND":
      return "Ekspor tidak ditemukan.";
    case "NETWORK_UNAVAILABLE":
      return "Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.";
    default:
      return "Berkas gagal diunduh. Coba lagi, atau buat ulang ekspornya.";
  }
}
