"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Outlet, PageMetadata } from "@anekasnack/types";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { buildOutletPanelHref, type OutletPanel as PanelState, type OutletQuery } from "../params";
import { OutletApproveDialog } from "./outlet-approve-dialog";
import { OutletDeleteDialog } from "./outlet-delete-dialog";
import { OutletPanel } from "./outlet-panel";
import { OutletsPagination } from "./outlets-pagination";
import { OutletsTable } from "./outlets-table";
import { OutletsToolbar } from "./outlets-toolbar";
import { PendingApprovalBanner } from "./pending-approval-banner";
import type { OutletRowPermissions } from "./outlet-row-actions";

export interface OutletsPermissions extends OutletRowPermissions {
  canCreate: boolean;
  /**
   * `price_code:read` — izin TERSENDIRI (§4.6), dan gudang tidak memilikinya meski
   * boleh menyunting outlet. Panel memakainya untuk memutuskan isian price code
   * disunting atau hanya ditampilkan.
   */
  canReadPriceCodes: boolean;
}

/**
 * Perakit layar daftar outlet.
 *
 * Keadaan panel dibaca dari URL (`?new=1` / `?edit={id}`) yang sudah di-parse di page,
 * bukan disimpan di sini — sehingga tombol Back menutup panel dan tautannya bisa dikirim
 * ke staf. Yang memang milik komponen ini hanyalah target dua dialog: keduanya tak perlu
 * bisa ditautkan, dan menaruhnya di URL justru membuat refresh membuka dialog hapus.
 */
export function OutletsView({
  outlets,
  metadata,
  query,
  panel,
  permissions,
  pendingCount,
  selectedProvince,
}: {
  outlets: Outlet[];
  metadata: PageMetadata;
  query: OutletQuery;
  panel: PanelState;
  permissions: OutletsPermissions;
  /** `null` = pengguna tak punya `outlet:approve`, jadi antrean bukan urusannya. */
  pendingCount: number | null;
  selectedProvince?: ComboboxOption;
}) {
  const router = useRouter();
  const [approveTarget, setApproveTarget] = useState<Outlet | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Outlet | null>(null);

  const closePanel = () =>
    router.push(buildOutletPanelHref(query, { mode: "closed" }), { scroll: false });

  const editingOutlet = panel.mode === "edit" ? outlets.find((o) => o.id === panel.id) : undefined;

  /**
   * Panel Ubah menunjuk outlet lewat id, sementara daftarnya berasal dari halaman yang
   * sedang tampil. Tautan `?edit=` dari halaman lain (atau dari staf) bisa menunjuk baris
   * yang tak ada di sini — panel tidak dibuka diam-diam sebagai form kosong.
   */
  const panelOpen = panel.mode === "new" || Boolean(editingOutlet);

  return (
    <div className="flex flex-col gap-4">
      {pendingCount !== null ? (
        <PendingApprovalBanner count={pendingCount} query={query} />
      ) : null}

      <OutletsToolbar
        query={query}
        selectedProvince={selectedProvince}
        totalElements={metadata.totalElements}
        canCreate={permissions.canCreate}
      />

      <OutletsTable
        outlets={outlets}
        query={query}
        permissions={permissions}
        canCreate={permissions.canCreate}
        onApprove={setApproveTarget}
        onDelete={setDeleteTarget}
      />

      <OutletsPagination metadata={metadata} query={query} />

      <OutletPanel
        open={panelOpen}
        outlet={editingOutlet}
        canReadPriceCodes={permissions.canReadPriceCodes}
        onClose={closePanel}
        onSaved={closePanel}
      />

      <OutletApproveDialog
        outlet={approveTarget}
        onClose={() => setApproveTarget(null)}
        onDone={() => setApproveTarget(null)}
      />

      <OutletDeleteDialog
        outlet={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDone={() => setDeleteTarget(null)}
      />
    </div>
  );
}
