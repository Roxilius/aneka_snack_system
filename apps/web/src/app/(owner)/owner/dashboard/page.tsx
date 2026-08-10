import { Suspense } from "react";
import {
  DashboardError,
  DashboardSkeleton,
  DashboardView,
  PeriodTabs,
  getOwnerDashboardView,
  parseDashboardPeriod,
  type DashboardPeriod,
} from "@/features/owner/dashboard";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";

/**
 * Dashboard owner (§14.1, endpoint 🔶). Data masuk via props dari Server Component.
 *
 * URL-first: periode hidup di `searchParams` (Promise di Next 16, wajib di-`await`)
 * sehingga bisa dibagikan/di-bookmark dan SSR memuat data yang benar sekali jalan.
 * `Suspense key={period}` membuat skeleton tampil setiap kali periode berganti,
 * bukan hanya pada muat pertama.
 *
 * Lonceng dirakit DI SINI karena `shared/ui/page-header` (lapisan bawah) tidak boleh
 * mengimpor `features/*` — pola SLOT yang sama dengan `logoutSlot` di AppShell.
 */
export default async function OwnerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const period = parseDashboardPeriod((await searchParams).period);

  return (
    <>
      <PageHeader
        title="Dashboard"
        actions={<PeriodTabs period={period} />}
        notificationSlot={<NotificationSlot />}
      />

      <div className="p-4 lg:p-6">
        <Suspense key={period} fallback={<DashboardSkeleton />}>
          <DashboardData period={period} />
        </Suspense>
      </div>
    </>
  );
}

async function DashboardData({ period }: { period: DashboardPeriod }) {
  const result = await getOwnerDashboardView(period);
  return result.ok ? (
    <DashboardView data={result.data} period={period} />
  ) : (
    <DashboardError failure={result} />
  );
}
