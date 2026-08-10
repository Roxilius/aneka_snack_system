import { Coins, Receipt, Truck, Wallet } from "lucide-react";
import Link from "next/link";
import type { OwnerDashboard } from "@anekasnack/types";
import { DISPLAY_TIME_ZONE, formatCurrency, formatNumber } from "@anekasnack/format";
import { PERIOD_LABEL, type DashboardPeriod } from "../api/views";
import { KpiCard } from "./kpi-card";
import { SalesTrendCard } from "./sales-trend-card";
import { LowStockCard, RecentOrdersCard, TopProductsCard } from "./dashboard-panels";

/**
 * Dashboard owner (§14.1). Urutan sengaja: empat angka besar → grafik → daftar yang
 * bisa ditindak. Hanya `totalSales` mengikuti `?period=`; piutang, kas, dan trip
 * adalah posisi saat ini, dan `salesTrend` selalu 30 hari — semuanya disebut di `hint`
 * agar angkanya tidak salah dibaca.
 *
 * Tidak ada pembanding periode ("naik 8%"): field seperti `previousTotalSales` belum
 * ada di kontrak §14.1. Begitu ditambahkan, tempatnya di `children` KpiCard pertama.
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
      <p className="tabular text-[0.7rem] text-hint">
        Angka per {nowWIB()} WIB · periode {PERIOD_LABEL[period].toLowerCase()}
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Penjualan"
          value={formatCurrency(data.totalSales)}
          hint={`Periode ${PERIOD_LABEL[period].toLowerCase()}`}
          icon={Coins}
        />
        <KpiCard
          label="Total Piutang"
          value={formatCurrency(data.totalReceivables)}
          hint="Posisi saat ini, bukan per periode"
          icon={Receipt}
          tone="warning"
        />
        <KpiCard
          label="Kas di Tangan"
          value={formatCurrency(data.totalCashOnHand)}
          hint="Posisi saat ini, bukan per periode"
          icon={Wallet}
          tone="info"
        />
        <KpiCard label="Trip Aktif" value={formatNumber(data.activeTrips)} icon={Truck}>
          <Link
            href="/owner/trips"
            className="mt-1.5 text-xs font-semibold text-primary-strong hover:underline"
          >
            Lihat daftar trip
          </Link>
        </KpiCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_1fr]">
        <SalesTrendCard trend={data.salesTrend} />
        <TopProductsCard products={data.topProducts} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.55fr]">
        <LowStockCard items={data.lowStockItems} count={data.lowStockCount} />
        <RecentOrdersCard orders={data.recentOrders} />
      </div>
    </div>
  );
}

/** Jam render server, ditampilkan WIB — web tidak menyimpan cache, jadi ini umur data. */
function nowWIB(): string {
  return new Date().toLocaleTimeString("id-ID", {
    timeZone: DISPLAY_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
}
