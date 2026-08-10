"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DASHBOARD_PERIODS, PERIOD_LABEL, type DashboardPeriod } from "../api/views";
import { cn } from "@/shared/lib/cn";

/**
 * Pemilih periode (§14.1 `?period=`). Sengaja Link, bukan state klien: periode ada di
 * URL sehingga bisa dibagikan/di-bookmark dan SSR memuat data yang benar tanpa fetch
 * kedua. Suspense di page memakai `key={period}` → skeleton muncul saat berpindah.
 */
export function PeriodTabs({ period }: { period: DashboardPeriod }) {
  const pathname = usePathname();
  return (
    <div
      role="tablist"
      aria-label="Periode data"
      className="flex gap-0.5 rounded-md border border-border bg-muted p-0.5"
    >
      {DASHBOARD_PERIODS.map((p) => {
        const active = p === period;
        return (
          <Link
            key={p}
            href={`${pathname}?period=${p}`}
            role="tab"
            aria-selected={active}
            scroll={false}
            className={cn(
              "min-h-9 flex-1 rounded-[0.3rem] px-3 py-2 text-center text-xs whitespace-nowrap transition-colors sm:text-[0.8rem]",
              active
                ? "bg-card font-semibold text-primary-strong shadow-xs"
                : "text-muted-foreground hover:text-primary-strong",
            )}
          >
            {PERIOD_LABEL[p]}
          </Link>
        );
      })}
    </div>
  );
}
