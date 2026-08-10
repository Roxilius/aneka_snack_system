"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PageMetadata, PriceCode } from "@anekasnack/types";
import {
  buildPricingPanelHref,
  type PriceCodeQuery,
  type PricingPanel as PanelState,
} from "../params";
import { PriceCodeDeleteDialog } from "./price-code-delete-dialog";
import { PriceCodePanel } from "./price-code-panel";
import { PriceCodesTable } from "./price-codes-table";
import { PricingPagination } from "./pricing-pagination";
import { PricingToolbar } from "./pricing-toolbar";
import type { PriceCodeRowPermissions } from "./price-code-row-actions";

export interface PricingPermissions extends PriceCodeRowPermissions {
  canCreate: boolean;
}

/**
 * Perakit layar daftar price code.
 *
 * Keadaan panel dibaca dari URL (`?new=1` / `?edit={id}`) yang sudah di-parse di page,
 * bukan disimpan di sini — sehingga tombol Back menutup panel dan tautannya bisa
 * dikirim. Yang memang milik komponen ini hanyalah target dialog hapus: ia tak perlu
 * bisa ditautkan, dan menaruhnya di URL membuat refresh membuka dialog hapus.
 */
export function PricingView({
  priceCodes,
  metadata,
  totalProducts,
  query,
  panel,
  permissions,
}: {
  priceCodes: PriceCode[];
  metadata: PageMetadata;
  /** Penyebut "3 dari 9"; `null` bila jumlah produk gagal dimuat. */
  totalProducts: number | null;
  query: PriceCodeQuery;
  panel: PanelState;
  permissions: PricingPermissions;
}) {
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<PriceCode | null>(null);

  const closePanel = () =>
    router.push(buildPricingPanelHref(query, { mode: "closed" }), { scroll: false });

  const editing = panel.mode === "edit" ? priceCodes.find((c) => c.id === panel.id) : undefined;

  /**
   * Panel Ubah menunjuk baris lewat id, sementara daftarnya berasal dari halaman yang
   * sedang tampil. Tautan `?edit=` dari halaman lain bisa menunjuk baris yang tak ada
   * di sini — panel tidak dibuka diam-diam sebagai form kosong.
   */
  const panelOpen = panel.mode === "new" || Boolean(editing);

  return (
    <div className="flex flex-col gap-4">
      <PricingToolbar
        query={query}
        totalElements={metadata.totalElements}
        canCreate={permissions.canCreate}
      />

      <PriceCodesTable
        priceCodes={priceCodes}
        totalProducts={totalProducts}
        query={query}
        permissions={permissions}
        canCreate={permissions.canCreate}
        onDelete={setDeleteTarget}
      />

      <PricingPagination metadata={metadata} query={query} />

      <PriceCodePanel
        open={panelOpen}
        priceCode={editing}
        onClose={closePanel}
        onSaved={closePanel}
      />

      <PriceCodeDeleteDialog
        priceCode={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDone={() => setDeleteTarget(null)}
      />
    </div>
  );
}
