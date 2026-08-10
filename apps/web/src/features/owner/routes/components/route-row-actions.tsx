"use client";

import Link from "next/link";
import { ListOrdered, MoreVertical, Pencil, Trash2 } from "lucide-react";
import type { Route } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buildRoutesPanelHref, routeDetailHref, type RouteQuery } from "../params";

export interface RouteRowPermissions {
  canUpdate: boolean;
  canDelete: boolean;
}

/**
 * Menu ⋮ satu baris rute.
 *
 * "Atur urutan kunjungan" ikut di sini meski barisnya sendiri sudah menautkan ke detail:
 * di lebar kartu (<1024px) nama rute dan menu ⋮ berdampingan, dan menu adalah tempat
 * pengguna mencari AKSI — bukan tautan yang kebetulan ada di teks.
 */
export function RouteRowActions({
  route,
  query,
  permissions,
  onDelete,
}: {
  route: Route;
  query: RouteQuery;
  permissions: RouteRowPermissions;
  onDelete: (route: Route) => void;
}) {
  if (!permissions.canUpdate && !permissions.canDelete) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Aksi untuk ${route.name}`}>
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {permissions.canUpdate ? (
          <>
            <DropdownMenuItem asChild>
              <Link href={buildRoutesPanelHref(query, { mode: "edit", id: route.id })} scroll={false}>
                <Pencil className="size-4" />
                Ubah nama &amp; deskripsi
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={routeDetailHref(route.id)}>
                <ListOrdered className="size-4" />
                Atur urutan kunjungan
              </Link>
            </DropdownMenuItem>
          </>
        ) : null}

        {permissions.canDelete ? (
          <>
            {permissions.canUpdate ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(route)}>
              <Trash2 className="size-4" />
              Hapus rute
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
