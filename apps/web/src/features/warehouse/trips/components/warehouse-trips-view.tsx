import Link from "next/link";
import { PackageCheck, Truck } from "lucide-react";
import type { PageMetadata, Trip } from "@anekasnack/types";
import { formatDate } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import { TripStatusBadge } from "@/shared/ui/trip-status-badge";
import { cn } from "@/shared/lib/cn";
import {
  buildTripsHref,
  canLoadVan,
  loadVanLabel,
  vanLoadingHref,
  type TripQuery,
  type TripStatusFilter,
} from "@/shared/lib/trip-params";

/**
 * Daftar trip GUDANG — pintu masuk muat van.
 *
 * Sengaja JAUH lebih sederhana daripada daftar owner, bukan salinannya: gudang tak
 * membuat trip, tak menutupnya, dan tak membaca angka uangnya. Yang dibutuhkannya cuma
 * "trip mana yang vannya perlu dimuat", jadi tak ada filter sales, tak ada panel, dan
 * tak ada menu ⋮ — hanya satu tombol per baris.
 *
 * Bakunya tab **Direncanakan**: muat van adalah pekerjaan H-1, dan daftar yang dibuka
 * dengan trip selesai di dalamnya hanya menambah baris yang harus dilewati.
 *
 * Server Component — tak ada state sama sekali, seluruh penyaringan hidup di URL.
 */
const STATUS_TABS: { value: TripStatusFilter; label: string }[] = [
  { value: "planned", label: "Direncanakan" },
  { value: "in_progress", label: "Berjalan" },
  { value: "all", label: "Semua" },
];

const PATHNAME = "/warehouse/trips";

export function WarehouseTripsView({
  trips,
  metadata,
  query,
  canCreateVanLoading,
}: {
  trips: Trip[];
  metadata: PageMetadata;
  query: TripQuery;
  /**
   * Izin `van_loading:create`. Dinamai lengkap supaya tidak tertukar dengan `canLoadVan`
   * dari `shared/lib/trip-params`, yang memutuskan hal LAIN: apakah STATUS tripnya masih
   * mengizinkan. Keduanya harus terpenuhi, dan menyamakan namanya membuat salah satunya
   * mudah terlupa.
   */
  canCreateVanLoading: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          <span className="tabular font-medium text-foreground">{metadata.totalElements}</span> trip
        </p>

        <div
          role="tablist"
          aria-label="Status trip"
          className="-mx-1 flex gap-0.5 overflow-x-auto px-1 py-0.5 sm:mx-0 sm:px-0"
        >
          <div className="flex shrink-0 gap-0.5 rounded-md border border-border bg-muted p-0.5">
            {STATUS_TABS.map((tab) => (
              <Link
                key={tab.value}
                href={buildTripsHref(query, { status: tab.value }, PATHNAME)}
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

      {trips.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <Truck aria-hidden className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">Tidak ada trip di tab ini</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Trip dibuat owner. Gudang memuat vannya setelah trip terjadwal.
            </p>
          </div>
        </div>
      ) : (
        <ul className="grid gap-2 lg:grid-cols-2">
          {trips.map((trip) => (
            <li
              key={trip.id}
              className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{trip.routeName ?? "Rute terhapus"}</p>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {trip.salesUserName ?? "Sales tidak diketahui"}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <TripStatusBadge status={trip.status} />
                  {/* Tanggal RENCANA — `LocalDate` tanpa jam, jadi tanpa argumen zona. */}
                  <span className="tabular text-xs text-muted-foreground">
                    {formatDate(trip.plannedStartDate)}
                    {trip.plannedEndDate ? ` – ${formatDate(trip.plannedEndDate)}` : ""}
                  </span>
                </div>
              </div>

              {/* Trip yang sudah SELESAI tidak menawarkan muat van sama sekali — aksi
                  yang pasti ditolak server tidak ditawarkan. Aturannya dari `shared/lib`,
                  bukan literal `!== "CLOSED"` yang dulu disalin ke sini: bar aksi detail
                  owner memutuskan hal yang sama, dan salinanlah yang tertinggal begitu
                  aturannya berubah. */}
              {canCreateVanLoading && canLoadVan(trip.status) ? (
                <Button variant="outline" size="sm" asChild className="shrink-0">
                  <Link href={vanLoadingHref(trip.id)}>
                    <PackageCheck className="size-4" />
                    {loadVanLabel(trip.status)}
                  </Link>
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {metadata.totalPages > 1 ? (
        <nav
          aria-label="Navigasi halaman trip"
          className="flex items-center justify-between border-t border-border pt-3 text-xs"
        >
          <PageLink query={query} page={metadata.page - 1} disabled={metadata.first}>
            Sebelumnya
          </PageLink>
          <span className="text-muted-foreground">
            <span className="tabular font-medium text-foreground">{metadata.page + 1}</span> /{" "}
            <span className="tabular">{metadata.totalPages}</span>
          </span>
          <PageLink query={query} page={metadata.page + 1} disabled={metadata.last}>
            Berikutnya
          </PageLink>
        </nav>
      ) : null}
    </div>
  );
}

function PageLink({
  query,
  page,
  disabled,
  children,
}: {
  query: TripQuery;
  page: number;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const className = cn(
    "inline-flex min-h-9 items-center rounded-md border border-border px-3 font-medium transition-colors",
    disabled ? "cursor-not-allowed text-muted-foreground opacity-50" : "hover:bg-muted",
  );
  // Nonaktif dirender `<span>`, bukan `<Link>` ber-`pointer-events-none`: tautan yang
  // dimatikan lewat CSS tetap bisa diaktifkan keyboard.
  if (disabled) {
    return (
      <span aria-hidden className={className}>
        {children}
      </span>
    );
  }
  return (
    <Link href={buildTripsHref(query, { page }, PATHNAME)} scroll={false} className={className}>
      {children}
    </Link>
  );
}
