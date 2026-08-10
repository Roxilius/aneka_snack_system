"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PageMetadata, Product } from "@anekasnack/types";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { buildPanelHref, type ProductPanel as PanelState, type ProductQuery } from "../params";
import { setProductActiveAction } from "../actions";
import { ProductDeleteDialog } from "./product-delete-dialog";
import { ProductPanel } from "./product-panel";
import { ProductsPagination } from "./products-pagination";
import { ProductsTable } from "./products-table";
import { ProductsToolbar } from "./products-toolbar";
import type { ProductRowPermissions } from "./product-row-actions";

export interface ProductsPermissions extends ProductRowPermissions {
  canCreate: boolean;
}

/**
 * Perakit layar daftar produk.
 *
 * Keadaan panel dibaca dari URL (`?new=1` / `?edit={id}`) yang sudah di-parse di page,
 * bukan disimpan di sini — sehingga tombol Back menutup panel dan tautannya bisa dikirim
 * ke staf. Yang memang milik komponen ini hanyalah target dialog hapus: ia tidak perlu
 * bisa ditautkan, dan menaruhnya di URL justru membuat refresh membuka dialog hapus.
 */
export function ProductsView({
  products,
  metadata,
  selectedCategory,
  query,
  panel,
  permissions,
}: {
  products: Product[];
  metadata: PageMetadata;
  /** Label kategori yang sedang difilter — URL hanya menyimpan idnya. */
  selectedCategory?: ComboboxOption;
  query: ProductQuery;
  panel: PanelState;
  permissions: ProductsPermissions;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const closePanel = () => router.push(buildPanelHref(query, { mode: "closed" }), { scroll: false });

  const editingProduct =
    panel.mode === "edit" ? products.find((p) => p.id === panel.id) : undefined;

  /**
   * Panel Ubah menunjuk produk lewat id, sementara daftarnya berasal dari halaman yang
   * sedang tampil. Tautan `?edit=` dari halaman lain (atau dari staf) bisa menunjuk baris
   * yang tak ada di sini — panel tidak dibuka diam-diam sebagai form kosong.
   */
  const panelOpen = panel.mode === "new" || Boolean(editingProduct);

  const toggleActive = (product: Product) => {
    startTransition(async () => {
      await setProductActiveAction(product.id, !product.isActive);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <ProductsToolbar
        query={query}
        selectedCategory={selectedCategory}
        totalElements={metadata.totalElements}
        canCreate={permissions.canCreate}
      />

      <ProductsTable
        products={products}
        query={query}
        permissions={permissions}
        onDelete={setDeleteTarget}
        onToggleActive={toggleActive}
      />

      <ProductsPagination metadata={metadata} query={query} />

      <ProductPanel
        open={panelOpen}
        product={editingProduct}
        onClose={closePanel}
        onSaved={closePanel}
      />

      <ProductDeleteDialog
        product={deleteTarget}
        canToggleActive={permissions.canUpdate}
        onClose={() => setDeleteTarget(null)}
        onDone={() => setDeleteTarget(null)}
      />
    </div>
  );
}
