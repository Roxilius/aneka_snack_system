"use client";

import Link from "next/link";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import type { Outlet } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buildOutletPanelHref, type OutletQuery } from "../params";

export interface OutletRowPermissions {
  canUpdate: boolean;
  canDelete: boolean;
}

export function OutletRowActions({
  outlet,
  query,
  permissions,
  onDelete,
}: {
  outlet: Outlet;
  query: OutletQuery;
  permissions: OutletRowPermissions;
  onDelete: (outlet: Outlet) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Aksi untuk ${outlet.name}`}>
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {permissions.canUpdate ? (
          <DropdownMenuItem asChild>
            <Link
              href={buildOutletPanelHref(query, { mode: "edit", id: outlet.id })}
              scroll={false}
            >
              <Pencil className="size-4" />
              Ubah data
            </Link>
          </DropdownMenuItem>
        ) : null}

        {permissions.canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(outlet)}>
              <Trash2 className="size-4" />
              Hapus outlet
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
