"use client";

import Link from "next/link";
import { Route as RouteIcon, Truck } from "lucide-react";
import type { Trip } from "@anekasnack/types";
import { formatDate } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { buildTripPanelHref, tripDetailHref, type TripQuery } from "../params";
import { TripStatusBadge } from "@/shared/ui/trip-status-badge";
import { TripRowActions, type TripRowPermissions } from "./trip-row-actions";

/**
 * Daftar trip. Satu sumber data, DUA bentuk: tabel di ≥1024px dan kartu di bawahnya.
 * Bukan tabel yang digulir menyamping — di 390px, tabel bergulir menyamar sebagai daftar
 * yang terpotong dan kolom paling kanan (aksi) tak pernah terlihat.
 *
 * Yang jadi tautan hanya SEL RUTE, bukan seluruh baris: baris-sebagai-tautan menelan
 * klik pada menu ⋮ di ujungnya.
 *
 * Tanggal memakai `formatDate` TANPA argumen zona: `plannedStartDate` adalah tanggal
 * RENCANA (`LocalDate` di backend, tanpa jam), bukan kejadian yang punya jam dinding —
 * memberinya `createdTz` akan menggesernya sehari di zona tertentu.
 */
export function TripsTable({
  trips,
  query,
  permissions,
  onClose,
}: {
  trips: Trip[];
  query: TripQuery;
  permissions: TripRowPermissions;
  onClose: (trip: Trip) => void;
}) {
  if (trips.length === 0) return <EmptyState query={query} canCreate={permissions.canCreate} />;

  return (
    <>
      {/* ≥1024px — tabel penuh */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Rute</TableHead>
              <TableHead className="w-56">Sales</TableHead>
              <TableHead className="w-48">Rencana</TableHead>
              <TableHead className="w-32">Status</TableHead>
              <TableHead className="w-14" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {trips.map((trip) => (
              <TableRow key={trip.id}>
                <TableCell>
                  <Link
                    href={tripDetailHref(trip.id)}
                    className="font-medium text-foreground underline-offset-4 hover:text-primary-strong hover:underline"
                  >
                    {/* Nama boleh null bila rutenya sudah dihapus — id sebagai cadangan
                        supaya barisnya tetap bisa dibuka, bukan jadi sel kosong. */}
                    {trip.routeName ?? <span className="text-muted-foreground">Rute terhapus</span>}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {trip.salesUserName ?? "—"}
                </TableCell>
                <TableCell className="tabular text-muted-foreground">
                  {formatDate(trip.plannedStartDate)}
                  {trip.plannedEndDate ? ` – ${formatDate(trip.plannedEndDate)}` : ""}
                </TableCell>
                <TableCell>
                  <TripStatusBadge status={trip.status} />
                </TableCell>
                <TableCell>
                  <TripRowActions trip={trip} permissions={permissions} onClose={onClose} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* <1024px — kartu */}
      <ul className="grid gap-2 sm:grid-cols-2 lg:hidden">
        {trips.map((trip) => (
          <li key={trip.id} className="rounded-lg border border-border bg-card p-3">
            <div className="flex items-start justify-between gap-2">
              <Link
                href={tripDetailHref(trip.id)}
                className="font-medium text-foreground underline-offset-4 hover:text-primary-strong hover:underline"
              >
                {trip.routeName ?? "Rute terhapus"}
              </Link>
              <TripRowActions trip={trip} permissions={permissions} onClose={onClose} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{trip.salesUserName ?? "—"}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <TripStatusBadge status={trip.status} />
              <span className="tabular text-xs text-muted-foreground">
                {formatDate(trip.plannedStartDate)}
                {trip.plannedEndDate ? ` – ${formatDate(trip.plannedEndDate)}` : ""}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Keadaan kosong MEMBEDAKAN "belum ada trip sama sekali" dari "filter ini tidak
 * menghasilkan apa-apa". Menyamakan keduanya membuat owner mengira datanya hilang lalu
 * membuat trip kedua untuk sales yang sudah punya.
 */
function EmptyState({ query, canCreate }: { query: TripQuery; canCreate: boolean }) {
  const menyaring = query.status !== "all" || Boolean(query.salesUserId);

  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      {menyaring ? (
        <RouteIcon aria-hidden className="size-8 text-muted-foreground" />
      ) : (
        <Truck aria-hidden className="size-8 text-muted-foreground" />
      )}
      <div>
        <p className="font-medium">{menyaring ? "Tidak ada trip yang cocok" : "Belum ada trip"}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {menyaring
            ? "Ubah saringan status atau sales untuk melihat trip lainnya."
            : "Trip menjadwalkan sales berkeliling sebuah rute. Vannya dimuat gudang H-1."}
        </p>
      </div>
      {!menyaring && canCreate ? (
        <Button size="sm" asChild>
          <Link href={buildTripPanelHref(query, { mode: "new" })} scroll={false}>
            Buat trip pertama
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
