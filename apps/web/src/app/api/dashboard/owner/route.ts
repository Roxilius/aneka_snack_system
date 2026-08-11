import type { OwnerDashboard, SalesComparison } from "@anekasnack/types";
import { apiSuccess, apiUnauthorized } from "@/shared/api/response";
import { readSessionId } from "@/app/api/_lib/cookies";
import { mockOwnerDashboard } from "@anekasnack/mock";

/**
 * KLASTER MOCK. Meniru §14.1 — endpointnya kini SUDAH ADA di backend
 * (`DashboardController`, 11 Agu 2026); route ini tetap dipakai saat `API_BASE_URL` kosong.
 *
 * Dua hal ditambahkan di sini, BUKAN di `@anekasnack/mock` (fixture base dipakai
 * berkas lain dan harus tetap kecil & deterministik):
 * 1. `?period=today|month|year` → `totalSales` + `salesComparison` berbeda, supaya
 *    pemilih periode benar-benar terasa saat mode mock.
 * 2. `salesTrend` dirakit relatif hari ini — 4 titik di fixture tidak cukup untuk menilai
 *    grafik.
 *
 * Bentuk trennya sengaja MENGIKUTI PERIODE persis seperti backend (§14.1): `today` →
 * 7 hari terakhir, `month` → tanggal 1 sampai hari ini, `year` → satu titik per bulan
 * sampai bulan berjalan. Dulu ia selalu 30 titik harian apa pun periodenya — perbedaan
 * bentuk antara mock dan backend nyata adalah jenis bug yang baru terlihat setelah
 * `API_BASE_URL` diisi, persis saat paling mahal ditemukan.
 *
 * Semuanya hilang sendiri begitu `API_BASE_URL` diisi.
 */
export async function GET(req: Request) {
  if (!readSessionId(req)) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);

  const period = new URL(req.url).searchParams.get("period") ?? "";
  const key = period in PERIOD_PRESET ? period : "month";
  const preset = PERIOD_PRESET[key];

  const data: OwnerDashboard = {
    ...mockOwnerDashboard,
    totalSales: preset.totalSales,
    salesComparison: preset.comparison,
    salesTrend: mockSalesTrend(key),
  };

  return apiSuccess(data, req);
}

/**
 * Angka pembanding dihitung DI SINI (mewakili backend), bukan di layar — FE hanya
 * menampilkan `deltaAmount`/`deltaPercent`/`direction` apa adanya.
 */
const PERIOD_PRESET: Record<string, { totalSales: number; comparison: SalesComparison }> = {
  today: {
    totalSales: 1_140_000,
    comparison: {
      previousTotalSales: 1_320_000,
      deltaAmount: -180_000,
      deltaPercent: -13.6,
      direction: "DOWN",
    },
  },
  month: {
    totalSales: 28_500_000,
    comparison: {
      previousTotalSales: 26_300_000,
      deltaAmount: 2_200_000,
      deltaPercent: 8.4,
      direction: "UP",
    },
  },
  year: {
    totalSales: 330_600_000,
    comparison: {
      previousTotalSales: 291_400_000,
      deltaAmount: 39_200_000,
      deltaPercent: 13.5,
      direction: "UP",
    },
  },
};

/** Deterministik (tanpa `Math.random`) agar render server & klien menghasilkan hal sama. */
const AMOUNTS_IN_THOUSANDS = [
  1850, 2100, 1750, 2450, 980, 1620, 2240, 2680, 1420, 1180, 1960, 2320, 2760, 1080, 1540, 2080,
  2480, 2900, 1640, 1260, 2020, 2380, 2820, 1160, 1720, 2260, 2640, 3080, 1480, 2540,
];

function mockSalesTrend(period: string): OwnerDashboard["salesTrend"] {
  const today = new Date();
  const dates = period === "year" ? monthlyBuckets(today) : dailyBuckets(period, today);

  return dates.map((d, i) => ({
    date: isoDate(d),
    // Bulan diberi skala lebih besar agar sumbu tren tahunan tidak terbaca seperti harian.
    amount: AMOUNTS_IN_THOUSANDS[i % AMOUNTS_IN_THOUSANDS.length] * (period === "year" ? 30_000 : 1_000),
  }));
}

/** `today` → 7 hari terakhir; `month` → tanggal 1 sampai hari ini. */
function dailyBuckets(period: string, today: Date): Date[] {
  const first =
    period === "today"
      ? new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6)
      : new Date(today.getFullYear(), today.getMonth(), 1);

  const days: Date[] = [];
  for (let d = first; d <= today; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    days.push(d);
  }
  return days;
}

/** Januari sampai bulan berjalan — bulan yang belum datang tidak dibuat (§14.1). */
function monthlyBuckets(today: Date): Date[] {
  const months: Date[] = [];
  for (let m = 0; m <= today.getMonth(); m += 1) {
    months.push(new Date(today.getFullYear(), m, 1));
  }
  return months;
}

/** Tanggal LOKAL, bukan `toISOString()` yang menggeser ke UTC dan bisa mundur sehari. */
function isoDate(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}
