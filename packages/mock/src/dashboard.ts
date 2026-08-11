/** Fixtures dashboard BASE (endpoint 🔶 belum ada di backend). */
import type { OwnerDashboard, SalesDashboard, WarehouseDashboard } from "@anekasnack/types";
import { IDS } from "./ids";

/**
 * Catatan waktu: `issuedAt` dari backend adalah timestamp NAIF ber-makna UTC, dan
 * `@anekasnack/format` menampilkannya memakai `createdTz` dokumennya. Jadi
 * "13.58 WIB" di layar ditulis "T06:58:00" di sini — bukan "T13:58:00".
 *
 * Seluruh `createdTz` di sini `Asia/Jakarta` karena memang begitu kenyataannya:
 * semua rute masih Sumatra. Itu DISENGAJA dan bukan celah — fixture ini dijaga
 * identik dengan seed SQL (`db-migration/V012`) supaya selisih apa pun antara mode
 * mock dan backend nyata langsung terbaca sebagai bug, dan memalsukan satu dokumen
 * jadi WITA di sini justru merusak jaring itu. Perilaku zona non-WIB dibuktikan di
 * `packages/format/src/format.test.ts` (WIB/WITA/WIT + lintas tengah malam) dan
 * `ValidTimeZoneValidatorTest`, bukan lewat data yang mengarang geografi.
 */
export const mockOwnerDashboard: OwnerDashboard = {
  totalSales: 28500000,
  // Seluruh angka pembanding dikomputasi backend (deltaPercent sudah dibulatkan);
  // FE hanya memformat — tidak menghitung ulang persen dari kedua total.
  salesComparison: {
    previousTotalSales: 26300000,
    deltaAmount: 2200000,
    deltaPercent: 8,
    direction: "UP",
  },
  totalReceivables: 8400000,
  totalCashOnHand: 12500000,
  activeTrips: 2,
  topProducts: [
    { productId: IDS.prodSanjai, productName: "Keripik Sanjai Balado 100g", totalQty: 1250, totalRevenue: 15000000 },
    { productId: IDS.prodRendang, productName: "Rendang Kering 250g", totalQty: 320, totalRevenue: 8000000 },
    { productId: IDS.prodKarak, productName: "Karak Kaliang 100g", totalQty: 640, totalRevenue: 3840000 },
    { productId: IDS.prodJangek, productName: "Kerupuk Jangek 100g", totalQty: 410, totalRevenue: 2870000 },
    { productId: IDS.prodSanjaiBesar, productName: "Keripik Sanjai Balado 500g", totalQty: 96, totalRevenue: 1440000 },
  ],
  salesTrend: [
    { date: "2026-07-22", amount: 1850000 },
    { date: "2026-07-23", amount: 2100000 },
    { date: "2026-07-24", amount: 1750000 },
    { date: "2026-07-25", amount: 2450000 },
  ],
  lowStockCount: 3,
  lowStockItems: [
    { productId: IDS.prodKarakBesar, name: "Karak Kaliang 200g", qty: 12, threshold: 30 },
    { productId: IDS.prodJangek, name: "Kerupuk Jangek 100g", qty: 24, threshold: 30 },
    { productId: IDS.prodRendang, name: "Rendang Kering 250g", qty: 28, threshold: 40 },
  ],
  recentOrders: [
    { id: IDS.invA, docNo: "IN-0726-000148", outletName: "Toko Sumber Rejeki", totalAmount: 1250000, issuedAt: "2026-07-25T06:58:00", createdTz: "Asia/Jakarta" },
    { id: IDS.invB, docNo: "IN-0726-000147", outletName: "Toko Maju Jaya", totalAmount: 340000, issuedAt: "2026-07-25T04:24:00", createdTz: "Asia/Jakarta" },
    { id: IDS.invC, docNo: "IN-0726-000146", outletName: "Warung Bundo Kanduang", totalAmount: 860000, issuedAt: "2026-07-25T03:05:00", createdTz: "Asia/Jakarta" },
    { id: IDS.invD, docNo: "IN-0726-000145", outletName: "Toko Sinar Minang", totalAmount: 2140000, issuedAt: "2026-07-25T02:12:00", createdTz: "Asia/Jakarta" },
  ],
};

export const mockWarehouseDashboard: WarehouseDashboard = {
  totalProducts: 18,
  totalStockValue: 245000000,
  todayMovements: { in: 8, out: 15, adjustment: 1 },
  lowStockItems: [{ productId: IDS.prodKarakBesar, name: "Karak Kaliang 200g", qty: 12, threshold: 30 }],
  recentMovements: [],
};

export const mockSalesDashboard: SalesDashboard = {
  todaySales: 850000,
  monthSales: 8500000,
  myOutstandingReceivables: 2400000,
  outletsToVisit: 5,
  topProductsByMe: [{ productId: IDS.prodSanjai, productName: "Keripik Sanjai Balado 100g", totalQty: 220, totalRevenue: 2640000 }],
  recentOrders: [
    { id: IDS.invA, docNo: "IN-0526-000001", outletName: "Toko Sumber Rejeki", totalAmount: 340000, issuedAt: "2026-05-30T10:00:00", createdTz: "Asia/Jakarta" },
  ],
  activeTrip: { id: IDS.tripAceh, routeName: "Rute Aceh", status: "IN_PROGRESS", currentDay: 3, totalDays: 14 },
};
