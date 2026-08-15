import Link from "next/link";
import { cn } from "@/shared/lib/cn";
import {
  FORECAST_PERIODS,
  PERIOD_LABEL,
  URGENCY_FILTERS,
  URGENCY_FILTER_LABEL,
  buildForecastHref,
  type ForecastQuery,
} from "../params";

/**
 * Pemilih periode + filter urgency. Keduanya `Link`, bukan state klien.
 *
 * Sengaja: periode ada di URL sehingga tautannya bisa dikirim/di-bookmark dan SSR memuat
 * data yang benar tanpa fetch kedua (pola `PeriodTabs` di Owner Dashboard). Karena itu pula
 * seluruh fitur ini tidak punya satu pun komponen `"use client"` — layar BACA-SAJA yang
 * seluruh keadaannya di URL tidak butuh JavaScript untuk bekerja.
 */
export function ForecastToolbar({ query, total }: { query: ForecastQuery; total: number }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          <span className="tabular font-medium text-foreground">{total}</span> produk aktif
        </p>

        <div
          role="tablist"
          aria-label="Jendela perhitungan"
          className="flex gap-0.5 rounded-md border border-border bg-muted p-0.5"
        >
          {FORECAST_PERIODS.map((period) => (
            <TabLink
              key={period}
              href={buildForecastHref(query, { period })}
              active={period === query.period}
              className="flex-1"
            >
              {PERIOD_LABEL[period]}
            </TabLink>
          ))}
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Saring menurut tingkat kebutuhan"
        className="flex flex-wrap gap-0.5 rounded-md border border-border bg-muted p-0.5"
      >
        {URGENCY_FILTERS.map((urgency) => (
          <TabLink
            key={urgency}
            href={buildForecastHref(query, { urgency })}
            active={urgency === query.urgency}
          >
            {URGENCY_FILTER_LABEL[urgency]}
          </TabLink>
        ))}
      </div>
    </div>
  );
}

function TabLink({
  href,
  active,
  className,
  children,
}: {
  href: string;
  active: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      role="tab"
      aria-selected={active}
      scroll={false}
      className={cn(
        "min-h-9 rounded-[0.3rem] px-3 py-2 text-center text-xs whitespace-nowrap transition-colors sm:text-[0.8rem]",
        active
          ? "bg-card font-semibold text-primary-strong shadow-xs"
          : "text-muted-foreground hover:text-primary-strong",
        className,
      )}
    >
      {children}
    </Link>
  );
}
