import { Coins, Landmark, Receipt, Truck } from "lucide-react";
import Link from "next/link";
import type { OwnerDashboard } from "@anekasnack/types";
import { formatCurrency, formatNumber } from "@anekasnack/format";
import { PERIOD_LABEL, type DashboardPeriod } from "../periods";
import { KpiCard } from "@/shared/ui/kpi-card";
import { SalesDeltaChip } from "./sales-delta-chip";
import { SalesTrendCard } from "./sales-trend-card";
import { LowStockCard, RecentOrdersCard, TopProductsCard } from "./dashboard-panels";
import { TopSalesCard } from "./top-sales-card";

/**
 * Dashboard owner (§14.1). Urutan sengaja: empat angka besar → grafik → daftar yang
 * bisa ditindak. Hanya `totalSales` mengikuti `?period=`; piutang, kas, dan trip
 * adalah posisi saat ini, dan `salesTrend` selalu 30 hari — semuanya disebut di `hint`
 * agar angkanya tidak salah dibaca.
 */
export function DashboardView({
  data,
  period,
}: {
  data: OwnerDashboard;
  period: DashboardPeriod;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Penjualan"
          value={formatCurrency(data.totalSales)}
          hint={data.salesComparison ? undefined : `Periode ${PERIOD_LABEL[period].toLowerCase()}`}
          icon={Coins}
        >
          {data.salesComparison ? (
            <SalesDeltaChip comparison={data.salesComparison} period={period} />
          ) : null}
        </KpiCard>
        <KpiCard
          label="Total Piutang"
          value={formatCurrency(data.totalReceivables)}
          hint="Posisi saat ini"
          icon={Receipt}
          tone="warning"
        />
        <KpiCard
          label="Kas Belum Disetor"
          value={formatCurrency(data.totalCashOnHand)}
          hint="Belum termasuk setoran berjalan"
          icon={Landmark}
          tone="info"
        />
        <KpiCard
          label="Trip Aktif"
          value={formatNumber(data.activeTrips)}
          unit="perjalanan"
          icon={Truck}
        >
          <Link
            href="/owner/trips"
            className="mt-1.5 text-xs font-semibold text-primary-strong hover:underline"
          >
            Lihat daftar trip →
          </Link>
        </KpiCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_1fr]">
        <SalesTrendCard trend={data.salesTrend} />
        <TopProductsCard products={data.topProducts} />
      </div>

      {/*
        Sales teratas (FR-PERF-04) diletakkan SESUDAH grafik tren dan SEBELUM daftar yang
        bisa ditindak: ia menjawab "siapa" atas angka penjualan di atasnya, bukan
        pekerjaan yang menunggu. Kartunya menautkan ke `/owner/performance`, tempat
        peringkat lengkapnya beserta tujuh KPI lain.
      */}
      <TopSalesCard rows={data.topSales} period={period} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.55fr]">
        <LowStockCard items={data.lowStockItems} count={data.lowStockCount} />
        <RecentOrdersCard orders={data.recentOrders} />
      </div>
    </div>
  );
}
