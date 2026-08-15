import type { ProductForecast } from "@anekasnack/types";
import { filterRows, sortRows, summarize, toRows } from "../selectors";
import type { ForecastQuery } from "../params";
import { ForecastSummaryCards } from "./forecast-summary";
import { ForecastTable } from "./forecast-table";
import { ForecastToolbar } from "./forecast-toolbar";

/**
 * Perakit layar Forecast. BACA-SAJA: tidak ada panel geser, dialog konsekuensi, maupun
 * Server Action — seluruh keadaannya (periode, saringan) hidup di URL.
 *
 * Urutannya: terjemahkan → urutkan → ringkas → saring. Ringkasan sengaja dihitung dari
 * daftar PENUH sebelum penyaringan, sebab kartu yang ikut menyusut saat tab diganti
 * berhenti menjadi ringkasan.
 */
export function ForecastView({
  forecasts,
  query,
}: {
  forecasts: ProductForecast[];
  query: ForecastQuery;
}) {
  const rows = sortRows(toRows(forecasts));
  const summary = summarize(rows);
  const visible = filterRows(rows, query.urgency);

  return (
    <div className="flex flex-col gap-4">
      <ForecastToolbar query={query} total={summary.total} />
      <ForecastSummaryCards summary={summary} period={query.period} />
      <ForecastTable rows={visible} query={query} hasAnyProduct={summary.total > 0} />
    </div>
  );
}
