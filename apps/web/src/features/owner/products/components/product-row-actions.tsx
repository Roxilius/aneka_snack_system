"use client";

import Link from "next/link";
import { Eye, MoreVertical, Pencil, Power, Trash2 } from "lucide-react";
import type { Product } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buildPanelHref, type ProductQuery } from "../params";

export interface ProductRowPermissions {
  canUpdate: boolean;
  canDelete: boolean;
}

/**
 * Aksi per-baris di balik menu "⋮".
 *
 * Dijadikan menu, bukan deretan tombol: di 390px empat tombol mendesak nama produk
 * keluar layar, dan Hapus yang berdampingan dengan Ubah terlalu mudah tersenggol jempol.
 */
export function ProductRowActions({
  product,
  query,
  permissions,
  onDelete,
  onToggleActive,
}: {
  product: Product;
  query: ProductQuery;
  permissions: ProductRowPermissions;
  onDelete?: (product: Product) => void;
  onToggleActive?: (product: Product) => void;
}) {
  const showToggle = permissions.canUpdate && Boolean(onToggleActive);
  const showDelete = permissions.canDelete && Boolean(onDelete);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Aksi untuk ${product.name}`}>
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem asChild>
          <Link href={`/owner/products/${product.id}`}>
            <Eye className="size-4" />
            Lihat detail
          </Link>
        </DropdownMenuItem>
        {permissions.canUpdate ? (
          <DropdownMenuItem asChild>
            <Link href={buildPanelHref(query, { mode: "edit", id: product.id })} scroll={false}>
              <Pencil className="size-4" />
              Ubah data
            </Link>
          </DropdownMenuItem>
        ) : null}
        {showToggle ? (
          <DropdownMenuItem onSelect={() => onToggleActive?.(product)}>
            <Power className="size-4" />
            {product.isActive ? "Nonaktifkan" : "Aktifkan"}
          </DropdownMenuItem>
        ) : null}
        {showDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete?.(product)}>
              <Trash2 className="size-4" />
              Hapus produk
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
