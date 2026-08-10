/**
 * Periode dashboard (§14.1 `?period=`) — modul MURNI, tanpa `server-only`.
 *
 * Sengaja terpisah dari `api/views.ts`: pemilih periode adalah komponen klien, dan
 * mengimpor konstanta ini dari `views.ts` akan ikut menarik `server-client.ts`
 * (server-only) ke bundel browser — kegagalan build, bukan sekadar kerapian.
 */
export type DashboardPeriod = "today" | "month" | "year";

export const DASHBOARD_PERIODS: readonly DashboardPeriod[] = ["today", "month", "year"] as const;

export const PERIOD_LABEL: Record<DashboardPeriod, string> = {
  today: "Hari ini",
  month: "Bulan ini",
  year: "Tahun ini",
};

/** Label pembanding pada chip delta, mis. "vs bulan lalu". */
export const PERIOD_PREVIOUS_LABEL: Record<DashboardPeriod, string> = {
  today: "vs kemarin",
  month: "vs bulan lalu",
  year: "vs tahun lalu",
};

/** Query `?period=` divalidasi di boundary; nilai tak dikenal → "month". */
export function parseDashboardPeriod(raw: string | string[] | undefined): DashboardPeriod {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return DASHBOARD_PERIODS.includes(value as DashboardPeriod)
    ? (value as DashboardPeriod)
    : "month";
}
