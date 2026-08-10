"use client";

import Link from "next/link";
import { PackageSearch } from "lucide-react";
import type { Product } from "@anekasnack/types";
import { formatCurrency, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/shared/lib/cn";
import { buildPanelHref, type ProductQuery } from "../params";
import { ProductRowActions, type ProductRowPermissions } from "./product-row-actions";

/**
 * Daftar produk. Satu sumber data, DUA bentuk: tabel di ≥1024px dan tumpukan kartu di
 * bawahnya. Bukan tabel yang di-scroll horizontal — di 390px, tabel bergulir menyamar
 * sebagai daftar yang terpotong, dan kolom paling kanan (aksi) tak pernah terlihat.
 */
export function ProductsTable({
  products,
  query,
  permissions,
  onDelete,
  onToggleActive,
}: {
  products: Product[];
  query: ProductQuery;
  permissions: ProductRowPermissions;
  onDelete: (product: Product) => void;
  onToggleActive: (product: Product) => void;
}) {
  if (products.length === 0) return <EmptyState query={query} canCreate={permissions.canUpdate} />;

  const actionsFor = (product: Product) => (
    <ProductRowActions
      product={product}
      query={query}
      permissions={permissions}
      onDelete={onDelete}
      onToggleActive={onToggleActive}
    />
  );

  return (
    <>
      {/* ≥1024px — tabel penuh */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-32">SKU</TableHead>
              <TableHead>Nama produk</TableHead>
              <TableHead className="w-40 text-right">Harga dasar</TableHead>
              <TableHead className="w-32 text-right">Ambang stok</TableHead>
              <TableHead className="w-28">Status</TableHead>
              <TableHead className="w-14" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((p) => (
              <TableRow key={p.id} className={cn(!p.isActive && "opacity-70")}>
                <TableCell className="tabular text-xs text-muted-foreground">{p.sku}</TableCell>
                <TableCell>
                  <ProductName product={p} />
                  <p className="text-xs text-muted-foreground">{p.categoryName ?? "—"}</p>
                </TableCell>
                <TableCell className="text-right">
                  <span className="tabular">{formatCurrency(p.basePrice)}</span>
                  <p className="text-xs text-muted-foreground">per {p.unit}</p>
                </TableCell>
                <TableCell className="tabular text-right">
                  {formatNumber(p.lowStockThreshold)}
                </TableCell>
                <TableCell>
                  <StatusBadge isActive={p.isActive} />
                </TableCell>
                <TableCell>{actionsFor(p)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* <1024px — kartu bertumpuk */}
      <ul className="flex flex-col gap-2 lg:hidden">
        {products.map((p) => (
          <li
            key={p.id}
            className={cn(
              "rounded-lg border border-border bg-card p-3",
              !p.isActive && "opacity-70",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <ProductName product={p} />
                <p className="mt-0.5 text-xs text-muted-foreground">
                  <span className="tabular">{p.sku}</span> · {p.categoryName ?? "—"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <StatusBadge isActive={p.isActive} />
                {actionsFor(p)}
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2 text-sm">
              <span className="tabular font-medium">
                {formatCurrency(p.basePrice)}
                <span className="text-xs font-normal text-muted-foreground"> / {p.unit}</span>
              </span>
              <span className="text-xs text-muted-foreground">
                ambang <span className="tabular">{formatNumber(p.lowStockThreshold)}</span>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function ProductName({ product }: { product: Product }) {
  return (
    <Link
      href={`/owner/products/${product.id}`}
      className="font-medium text-foreground underline-offset-4 hover:text-primary-strong hover:underline"
    >
      {product.name}
    </Link>
  );
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge variant={isActive ? "success" : "muted"}>
      <span
        aria-hidden
        className="mr-1 inline-block size-1.5 rounded-full bg-current opacity-70 align-middle"
      />
      {isActive ? "Aktif" : "Nonaktif"}
    </Badge>
  );
}

/**
 * Keadaan kosong membedakan "belum ada produk" dari "filter tidak menemukan apa pun" —
 * keduanya terlihat sama di layar, tapi hanya satu yang bisa diperbaiki pengguna.
 */
function EmptyState({ query, canCreate }: { query: ProductQuery; canCreate: boolean }) {
  const filtered = Boolean(query.search || query.categoryId || query.status !== "all");

  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      <PackageSearch aria-hidden className="size-8 text-muted-foreground" />
      {filtered ? (
        <>
          <p className="text-sm font-medium">Tidak ada produk yang cocok</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Coba ubah kata kunci, pilih kategori lain, atau lihat tab Semua.
          </p>
          <Button variant="outline" size="sm" asChild>
            <Link href="/owner/products">Bersihkan filter</Link>
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm font-medium">Belum ada produk</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Produk yang ditambahkan di sini yang akan muncul di daftar harga dan aplikasi sales.
          </p>
          {canCreate ? (
            <Button size="sm" asChild>
              <Link href={buildPanelHref(query, { mode: "new" })} scroll={false}>
                Tambah produk pertama
              </Link>
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
