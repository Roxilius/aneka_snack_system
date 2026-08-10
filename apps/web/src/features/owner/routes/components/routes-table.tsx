"use client";

import Link from "next/link";
import { ChevronRight, Route as RouteIcon } from "lucide-react";
import type { Route } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { buildRoutesPanelHref, routeDetailHref, type RouteQuery } from "../params";
import { RouteRowActions, type RouteRowPermissions } from "./route-row-actions";

/**
 * Daftar rute. Satu sumber data, DUA bentuk: tabel di ≥1024px dan kartu di bawahnya.
 * Bukan tabel yang di-scroll horizontal — di 390px, tabel bergulir menyamar sebagai
 * daftar yang terpotong, dan kolom paling kanan tak pernah terlihat.
 *
 * Baris ADALAH tautan ke halaman detail (pola daftar Harga Outlet): di sini detail
 * memang punya isi sendiri — penyusun urutan kunjungan — yang tidak muat di panel geser.
 */
export function RoutesTable({
  routes,
  query,
  permissions,
  canCreate,
  onDelete,
}: {
  routes: Route[];
  query: RouteQuery;
  permissions: RouteRowPermissions;
  canCreate: boolean;
  onDelete: (route: Route) => void;
}) {
  if (routes.length === 0) {
    return <EmptyState query={query} canCreate={canCreate} />;
  }

  return (
    <>
      {/* ≥1024px — tabel penuh; kolom angka rata kanan. */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Nama</TableHead>
              <TableHead className="w-40 text-right">Jumlah outlet</TableHead>
              <TableHead className="w-44 text-right">Dipakai trip</TableHead>
              <TableHead className="w-14" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {routes.map((route) => (
              <TableRow key={route.id}>
                <TableCell>
                  {/* Tautan menempati sel nama, bukan seluruh baris: baris yang jadi
                      tautan akan menelan klik pada menu ⋮ di ujungnya. */}
                  <Link
                    href={routeDetailHref(route.id)}
                    className="block min-w-0 font-medium underline-offset-4 hover:underline"
                  >
                    <span className="block truncate">{route.name}</span>
                  </Link>
                  {route.description ? (
                    <p className="truncate text-xs text-muted-foreground">{route.description}</p>
                  ) : null}
                </TableCell>
                <TableCell className="text-right text-sm">
                  <OutletCount count={route.outletCount} />
                </TableCell>
                <TableCell className="text-right text-sm">
                  <TripCount count={route.tripCount} />
                </TableCell>
                <TableCell>
                  <RouteRowActions
                    route={route}
                    query={query}
                    permissions={permissions}
                    onDelete={onDelete}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* <1024px — kartu; dua kolom mulai 640px karena isinya pendek. */}
      <ul className="grid gap-2 sm:grid-cols-2 lg:hidden">
        {routes.map((route) => (
          <li key={route.id} className="rounded-lg border border-border bg-card p-3">
            <div className="flex items-start justify-between gap-2">
              <Link
                href={routeDetailHref(route.id)}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2"
              >
                <span className="truncate font-medium">{route.name}</span>
                <ChevronRight aria-hidden className="ml-auto size-4 shrink-0 text-muted-foreground" />
              </Link>
              <RouteRowActions
                route={route}
                query={query}
                permissions={permissions}
                onDelete={onDelete}
              />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
              <OutletCount count={route.outletCount} />
              <TripCount count={route.tripCount} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Angka agregat dari backend — BUKAN `route.outlets.length`, yang hanya tahu satu halaman. */
function OutletCount({ count }: { count: number }) {
  if (count === 0) {
    return <span className="text-muted-foreground">belum ada outlet</span>;
  }
  return <span className="tabular">{count} outlet</span>;
}

/**
 * `0` ditulis "belum dipakai", bukan "0 trip": itulah satu-satunya rute yang aman
 * dihapus, dan kalimatnya harus menyebut hal itu — bukan angka yang harus ditafsirkan
 * sendiri. Selain nol disebut "berjalan" karena yang dihitung memang trip aktif
 * (PLANNED/IN_PROGRESS), himpunan yang sama dengan yang ditolak guard hapus.
 */
function TripCount({ count }: { count: number }) {
  if (count === 0) {
    return <span className="text-muted-foreground">belum dipakai</span>;
  }
  return <span className="tabular">{count} trip berjalan</span>;
}

/**
 * Keadaan kosong membedakan "belum ada rute" dari "pencarian tidak menemukan apa pun" —
 * keduanya terlihat sama di layar, tapi hanya satu yang bisa diperbaiki pengguna.
 */
function EmptyState({ query, canCreate }: { query: RouteQuery; canCreate: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      <RouteIcon aria-hidden className="size-8 text-muted-foreground" />
      {query.search ? (
        <>
          <p className="text-sm font-medium">Tidak ada rute yang cocok</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Coba kata kunci lain, atau bersihkan pencarian.
          </p>
          <Button variant="outline" size="sm" asChild>
            <Link href="/owner/routes">Bersihkan pencarian</Link>
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm font-medium">Belum ada rute</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Rute adalah urutan outlet yang disinggahi satu perjalanan van, mis.
            &ldquo;Rute Aceh&rdquo;. Trip dibuat dengan memilih salah satu rute.
          </p>
          {canCreate ? (
            <Button size="sm" asChild>
              <Link href={buildRoutesPanelHref(query, { mode: "new" })} scroll={false}>
                Tambah rute pertama
              </Link>
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
