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

/**
 * Dashboard owner (§14.1, endpoint 🔶). Data masuk via props dari Server Component.
 * `Suspense key={period}` membuat skeleton tampil setiap kali periode berganti,
 * bukan hanya pada muat pertama.
 */
export default async function OwnerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const period = parseDashboardPeriod((await searchParams).period);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-lg font-semibold">Dashboard</h1>
        <PeriodTabs period={period} />
      </div>

      <Suspense key={period} fallback={<DashboardSkeleton />}>
        <DashboardData period={period} />
      </Suspense>
    </div>
  );
}

async function DashboardData({ period }: { period: DashboardPeriod }) {
  const data = await getOwnerDashboardView(period);
  if (!data) return <DashboardError detail="GET /dashboard/owner gagal" />;
  return <DashboardView data={data} period={period} />;
}
