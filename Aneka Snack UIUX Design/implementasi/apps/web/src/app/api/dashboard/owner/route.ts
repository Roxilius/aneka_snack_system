import type { OwnerDashboard } from "@anekasnack/types";
import { apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { readSessionId } from "@/app/api/_lib/cookies";
import { mockOwnerDashboard } from "@anekasnack/mock";

/**
 * KLASTER MOCK. Meniru §14.1 (endpoint 🔶 belum ada di backend).
 *
 * Dua hal ditambahkan di sini, BUKAN di `@anekasnack/mock` (fixture base dipakai
 * test lain dan harus tetap kecil & deterministik):
 * 1. `?period=today|month|year` → totalSales berbeda, supaya pemilih periode di UI
 *    benar-benar terasa saat mode mock.
 * 2. `salesTrend` dipanjangkan ke 30 titik — kontrak menyebut tren 30 hari, dan
 *    grafik tidak bisa dinilai dengan 4 titik.
 * Keduanya hilang sendiri begitu `API_BASE_URL` diisi (server-client memakai backend).
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const period = new URL(req.url).searchParams.get("period");
  const factor = period === "today" ? 0.04 : period === "year" ? 11.6 : 1;

  const data: OwnerDashboard = {
    ...mockOwnerDashboard,
    totalSales: Math.round(mockOwnerDashboard.totalSales * factor),
    salesTrend: mockSalesTrend(),
  };

  return apiSuccess(data, req);
}

/** 30 hari deterministik (tanpa Math.random agar SSR & klien sama). */
function mockSalesTrend(): OwnerDashboard["salesTrend"] {
  const amounts = [
    1850, 2100, 1750, 2450, 980, 1620, 2240, 2680, 1420, 1180, 1960, 2320, 2760, 1080, 1540, 2080,
    2480, 2900, 1640, 1260, 2020, 2380, 2820, 1160, 1720, 2260, 2640, 3080, 1480, 2540,
  ];
  const today = new Date();
  return amounts.map((thousands, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (amounts.length - 1 - i));
    return { date: d.toISOString().slice(0, 10), amount: thousands * 1000 };
  });
}
