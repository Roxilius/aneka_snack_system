import Link from "next/link";
import { ArrowLeft, CalendarDays, Navigation, Truck, User } from "lucide-react";
import type { TripDetail } from "@anekasnack/types";
import { formatDate, formatDateTime } from "@anekasnack/format";
import { TripStatusBadge } from "@/shared/ui/trip-status-badge";
import { tripMonitorHref } from "../../params";

/**
 * Header halaman detail trip.
 *
 * Dua jenis waktu, dua perlakuan yang SENGAJA berbeda:
 * - `plannedStartDate`/`plannedEndDate` adalah TANGGAL rencana (`LocalDate` di backend,
 *   tanpa jam) → `formatDate` tanpa argumen zona. Memberinya zona akan menggesernya
 *   sehari di wilayah tertentu;
 * - `actualStartAt` adalah KEJADIAN ber-jam-dinding → `formatDateTime(iso, createdTz)`
 *   berlabel WIB/WITA/WIT, sebab trip bisa dimulai di zona mana pun.
 */
export function TripDetailHeader({ trip }: { trip: TripDetail }) {
  return (
    <div className="flex flex-col gap-3">
      <Link
        href="/owner/trips"
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Kembali ke daftar trip
      </Link>

      <div className="rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold">
              {trip.routeName ?? "Rute terhapus"}
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <User aria-hidden className="size-4" />
              {trip.salesUserName ?? "Sales tidak diketahui"}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <TripStatusBadge status={trip.status} />
            {/* Tautan ke pemantauan (UC-O-18b) berdiri di HEADER, bukan di bar aksi:
                bar aksi menghilang seluruhnya saat tak ada aksi yang boleh dilakukan
                (trip Selesai bagi owner tanpa `van_loading:create`), padahal pemantauan
                tetap berguna di sana sebagai ringkasan. Izinnya `trip:read` — sama dengan
                halaman ini, jadi tautan ini tak pernah berakhir di `/403`. */}
            <Link
              href={tripMonitorHref(trip.id)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-strong hover:underline"
            >
              <Navigation aria-hidden className="size-3.5" />
              Pantau di peta
            </Link>
          </div>
        </div>

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <CalendarDays aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <dt className="text-muted-foreground">Rencana</dt>
              <dd className="tabular">
                {formatDate(trip.plannedStartDate)}
                {trip.plannedEndDate ? ` – ${formatDate(trip.plannedEndDate)}` : ""}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Truck aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <dt className="text-muted-foreground">Mulai sebenarnya</dt>
              <dd className="tabular">
                {trip.actualStartAt ? (
                  formatDateTime(trip.actualStartAt, trip.createdTz)
                ) : (
                  /* Bukan data yang hilang: trip berpindah ke Berjalan sebagai AKIBAT
                     muat van, jadi selama vannya belum dimuat memang belum ada waktu. */
                  <span className="text-muted-foreground">Menunggu muat van</span>
                )}
              </dd>
            </div>
          </div>
        </dl>

        {trip.notes ? (
          <p className="mt-4 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
            {trip.notes}
          </p>
        ) : null}
      </div>
    </div>
  );
}
