import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Product } from "@anekasnack/types";
import { Badge } from "@/components/ui/badge";
import { ProductDetailActions } from "./product-detail-actions";

/**
 * Judul, identitas, dan aksi. Dirender SEGERA — tanpa menunggu satu pun dari lima sumber
 * lain — sehingga owner yang datang dari peringatan dashboard langsung melihat bahwa ia
 * berada di produk yang benar, meski kartu stoknya masih dimuat.
 */
export function ProductDetailHeader({
  product,
  canUpdate,
  canDelete,
}: {
  product: Product;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Remah roti" className="flex items-center gap-1 text-xs text-muted-foreground">
        <Link
          href="/owner/products"
          className="underline-offset-4 hover:text-foreground hover:underline"
        >
          Produk
        </Link>
        <ChevronRight aria-hidden className="size-3.5 shrink-0" />
        <span className="truncate text-foreground">{product.name}</span>
      </nav>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold sm:text-2xl">{product.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="tabular">
              {product.sku}
            </Badge>
            <span className="text-sm text-muted-foreground">{product.categoryName ?? "—"}</span>
            <Badge variant={product.isActive ? "success" : "muted"}>
              <span
                aria-hidden
                className="mr-1 inline-block size-1.5 rounded-full bg-current opacity-70 align-middle"
              />
              {product.isActive ? "Aktif" : "Nonaktif"}
            </Badge>
          </div>
        </div>

        <ProductDetailActions product={product} canUpdate={canUpdate} canDelete={canDelete} />
      </div>
    </div>
  );
}
