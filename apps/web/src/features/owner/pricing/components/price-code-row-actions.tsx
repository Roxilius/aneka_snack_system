"use client";

import Link from "next/link";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import type { PriceCode } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buildPricingPanelHref, type PriceCodeQuery } from "../params";

export interface PriceCodeRowPermissions {
  canUpdate: boolean;
  canDelete: boolean;
}

/**
 * Menu ⋮ satu baris price code. Hanya Ubah (identitas: kode/nama/deskripsi) dan Hapus —
 * menyunting HARGA ada di halaman detail, karena ia menyunting puluhan produk sekaligus
 * dan tidak muat di panel geser.
 */
export function PriceCodeRowActions({
  priceCode,
  query,
  permissions,
  onDelete,
}: {
  priceCode: PriceCode;
  query: PriceCodeQuery;
  permissions: PriceCodeRowPermissions;
  onDelete: (priceCode: PriceCode) => void;
}) {
  if (!permissions.canUpdate && !permissions.canDelete) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Aksi untuk ${priceCode.name}`}>
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {permissions.canUpdate ? (
          <DropdownMenuItem asChild>
            <Link
              href={buildPricingPanelHref(query, { mode: "edit", id: priceCode.id })}
              scroll={false}
            >
              <Pencil className="size-4" />
              Ubah kode &amp; nama
            </Link>
          </DropdownMenuItem>
        ) : null}

        {permissions.canDelete ? (
          <>
            {permissions.canUpdate ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(priceCode)}>
              <Trash2 className="size-4" />
              Hapus price code
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
