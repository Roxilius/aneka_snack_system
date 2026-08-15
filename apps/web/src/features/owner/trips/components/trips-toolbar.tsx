"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { formatNumber } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/shared/ui/combobox";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { cn } from "@/shared/lib/cn";
import { searchSalesUsersAction } from "../actions";
import {
  buildTripPanelHref,
  buildTripsHref,
  type TripQuery,
  type TripStatusFilter,
} from "../params";

/**
 * "Berjalan" ditaruh tepat setelah "Semua" — bukan urut abjad — karena itulah tab yang
 * paling sering dituju owner: hanya trip berjalan yang menuntut sesuatu darinya.
 */
const STATUS_TABS: { value: TripStatusFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "in_progress", label: "Berjalan" },
  { value: "planned", label: "Direncanakan" },
  { value: "closed", label: "Selesai" },
];

/**
 * Toolbar daftar trip.
 *
 * TIDAK ada kotak cari teks: `GET /trips` hanya menerima `salesUserId` dan `status`.
 * Kotak cari yang menyaring di layar akan berbohong begitu hasilnya lebih dari satu
 * halaman — persis jebakan yang sudah dihindari toolbar lain di repo ini.
 */
export function TripsToolbar({
  query,
  selectedSales,
  totalElements,
  canCreate,
  pathname,
}: {
  query: TripQuery;
  /** Label sales yang sedang difilter — URL hanya menyimpan idnya. */
  selectedSales?: ComboboxOption;
  totalElements: number;
  canCreate: boolean;
  pathname?: string;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const navigate = (patch: Partial<TripQuery>) => {
    startTransition(() => {
      // `scroll: false` — mengubah filter bukan berpindah halaman; melompat ke atas
      // membuat owner kehilangan baris yang sedang dilihat.
      router.replace(buildTripsHref(query, patch, pathname), { scroll: false });
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          <span className="tabular font-medium text-foreground">
            {formatNumber(totalElements)}
          </span>{" "}
          trip
        </p>

        {canCreate ? (
          <Button size="sm" asChild className="shrink-0">
            <Link href={buildTripPanelHref(query, { mode: "new" }, pathname)} scroll={false}>
              <Plus className="size-4" />
              Buat<span className="hidden sm:inline"> trip</span>
            </Link>
          </Button>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="lg:w-72">
          <Combobox
            value={query.salesUserId}
            selected={selectedSales}
            fetcher={searchSalesUsersAction}
            onChange={(option) => navigate({ salesUserId: option?.value ?? "" })}
            placeholder="Semua sales"
            searchPlaceholder="Cari nama sales…"
            emptyText="Sales tidak ditemukan."
            ariaLabel="Filter sales"
          />
        </div>

        {/* Bergulir mendatar HANYA di sini bila sempit — empat tab tidak muat di 390px,
            dan menumpuknya jadi empat baris memakan layar yang dibutuhkan daftar.
            Tabelnya sendiri tetap tidak pernah bergulir menyamping. */}
        <div
          role="tablist"
          aria-label="Status trip"
          className="-mx-1 flex gap-0.5 overflow-x-auto px-1 py-0.5 sm:mx-0 sm:px-0"
        >
          <div className="flex shrink-0 gap-0.5 rounded-md border border-border bg-muted p-0.5">
            {STATUS_TABS.map((tab) => (
              <Link
                key={tab.value}
                href={buildTripsHref(query, { status: tab.value }, pathname)}
                role="tab"
                aria-selected={tab.value === query.status}
                scroll={false}
                replace
                className={cn(
                  "min-h-8 shrink-0 rounded-[0.3rem] px-3 py-1.5 text-center text-xs font-medium transition-colors",
                  tab.value === query.status
                    ? "bg-card font-semibold text-primary-strong shadow-xs"
                    : "text-muted-foreground hover:text-primary-strong",
                )}
              >
                {tab.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
