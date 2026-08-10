import "server-only";
import type { OwnerDashboard } from "@anekasnack/types";
import { serverApiGet } from "@/server/server-client";

/**
 * View model dashboard owner (SSR). LAYER PERMANEN. Endpoint 🔶 (§14.1) — mode mock
 * dilayani `app/api/dashboard/owner`; saat `API_BASE_URL` diisi → Spring Boot.
 */
export type DashboardPeriod = "today" | "month" | "year";

export const DASHBOARD_PERIODS: readonly DashboardPeriod[] = ["today", "month", "year"] as const;

export const PERIOD_LABEL: Record<DashboardPeriod, string> = {
  today: "Hari ini",
  month: "Bulan ini",
  year: "Tahun ini",
};

/** Query `?period=` divalidasi di boundary; nilai tak dikenal → "month". */
export function parseDashboardPeriod(raw: string | string[] | undefined): DashboardPeriod {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return DASHBOARD_PERIODS.includes(value as DashboardPeriod) ? (value as DashboardPeriod) : "month";
}

export async function getOwnerDashboardView(period: DashboardPeriod): Promise<OwnerDashboard | null> {
  return serverApiGet<OwnerDashboard>(`/api/dashboard/owner?period=${period}`);
}
