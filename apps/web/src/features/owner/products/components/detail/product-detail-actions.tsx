"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreVertical, Pencil, Power, Trash2 } from "lucide-react";
import type { Product } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { setProductActiveAction } from "../../actions";
import { ProductDeleteDialog } from "../product-delete-dialog";

/**
 * Aksi halaman detail: "Ubah data" dipisah sebagai tombol tersendiri karena itulah yang
 * paling sering dipakai; sisanya — yang jarang dan berkonsekuensi — masuk ke menu "⋮".
 *
 * "Ubah data" mengarah ke `/owner/products?edit={id}`, yaitu panel yang SAMA dengan yang
 * dipakai di daftar. Satu form untuk dua tempat: kalau halaman ini punya form sendiri,
 * aturan validasi dan mode SKU-nya pasti akan menyimpang tanpa ada yang gagal.
 */
export function ProductDetailActions({
  product,
  canUpdate,
  canDelete,
}: {
  product: Product;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const showMenu = canUpdate || canDelete;

  return (
    <div className="flex shrink-0 items-center gap-2">
      {canUpdate ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={`/owner/products?edit=${product.id}`} scroll={false}>
            <Pencil className="size-4" />
            Ubah data
          </Link>
        </Button>
      ) : null}

      {showMenu ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Aksi lain untuk produk ini">
              <MoreVertical className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {canUpdate ? (
              <DropdownMenuItem
                disabled={pending}
                onSelect={() =>
                  startTransition(async () => {
                    await setProductActiveAction(product.id, !product.isActive);
                  })
                }
              >
                <Power className="size-4" />
                {product.isActive ? "Nonaktifkan" : "Aktifkan"}
              </DropdownMenuItem>
            ) : null}
            {canDelete ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleteTarget(product)}>
                  <Trash2 className="size-4" />
                  Hapus produk
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}

      <ProductDeleteDialog
        product={deleteTarget}
        canToggleActive={canUpdate}
        onClose={() => setDeleteTarget(null)}
        onDone={() => {
          setDeleteTarget(null);
          // Produk yang dihapus tidak punya halaman lagi — bertahan di sini akan
          // menampilkan "tidak ditemukan" pada refresh berikutnya.
          router.push("/owner/products");
        }}
      />
    </div>
  );
}
